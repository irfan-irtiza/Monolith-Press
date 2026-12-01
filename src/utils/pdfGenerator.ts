import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';
import type {
  DocumentPage,
  ExportSettings,
  ImageAdjustments,
  ImageCropRect,
  ImagePageItem,
  TextFontFamily,
} from '../types/pdf';
import {
  applyAdjustmentsToCanvas,
  hasActiveCrop,
  isDefaultAdjustments,
} from './imageProcessing';
import {
  computeImagePlacement,
  getEffectiveTextMarginsPts,
  getMarginsPts,
  getPageDimensionsPts,
  paginateTextSnippet,
} from './pdfLayout';

export type AssetFetcher = (src: string) => Promise<Uint8Array>;

function isPngBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  );
}

function isJpegBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/**
 * Sanitizes characters outside WinAnsi encoding for standard PDF Type1 fonts
 * so pdf-lib never throws on smart punctuation or em-dashes.
 */
export function sanitizeWinAnsi(text: string): string {
  return text
    .replace(/\u2014/g, '--')
    .replace(/\u2013/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/\u2022/g, '*')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');
}

async function defaultAssetFetcher(src: string): Promise<Uint8Array> {
  const response = await fetch(src);
  if (!response.ok) {
    throw new Error(`Unable to read image asset: ${src}`);
  }
  const buffer = await response.arrayBuffer();
  return new Uint8Array(buffer);
}

async function rasterizeImage(
  src: string,
  targetWidthPx: number,
  targetHeightPx: number,
  rotation: 0 | 90 | 180 | 270,
  crop: ImageCropRect | undefined,
  adjustments: ImageAdjustments | undefined,
  format: 'png' | 'jpg',
  jpegQuality: number
): Promise<Uint8Array> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new Error('Canvas rasterization requires a browser DOM context.');
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Failed to decode image for PDF export: ${src}`));
    el.src = src;
  });

  const natW = img.naturalWidth || 1;
  const natH = img.naturalHeight || 1;
  const isSideways = rotation === 90 || rotation === 270;
  const fullRotW = isSideways ? natH : natW;
  const fullRotH = isSideways ? natW : natH;

  // Intermediate rotated canvas capped at 4096px edge for fast high-res cropping
  const rotMaxEdge = 4096;
  const rotScale = Math.min(1, rotMaxEdge / Math.max(fullRotW, fullRotH, 1));
  const rotW = Math.max(1, Math.round(fullRotW * rotScale));
  const rotH = Math.max(1, Math.round(fullRotH * rotScale));

  const rotCanvas = document.createElement('canvas');
  rotCanvas.width = rotW;
  rotCanvas.height = rotH;
  const rotCtx = rotCanvas.getContext('2d');
  if (!rotCtx) throw new Error('Unable to initialize 2D canvas context for export.');

  rotCtx.imageSmoothingEnabled = true;
  rotCtx.imageSmoothingQuality = 'high';
  rotCtx.translate(rotW / 2, rotH / 2);
  rotCtx.rotate((rotation * Math.PI) / 180);
  const rotDrawW = isSideways ? rotH : rotW;
  const rotDrawH = isSideways ? rotW : rotH;
  rotCtx.drawImage(img, -rotDrawW / 2, -rotDrawH / 2, rotDrawW, rotDrawH);

  // Target output canvas capped at 8192px edge
  const maxEdge = 8192;
  const scaleClamp = Math.min(1, maxEdge / Math.max(targetWidthPx, targetHeightPx, 1));
  const canvasW = Math.max(1, Math.round(targetWidthPx * scaleClamp));
  const canvasH = Math.max(1, Math.round(targetHeightPx * scaleClamp));

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize 2D canvas context for export.');

  if (format === 'jpg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const sx = crop ? crop.x * rotW : 0;
  const sy = crop ? crop.y * rotH : 0;
  const sw = crop ? Math.max(1, crop.width * rotW) : rotW;
  const sh = crop ? Math.max(1, crop.height * rotH) : rotH;

  ctx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, canvasW, canvasH);
  applyAdjustmentsToCanvas(ctx, canvasW, canvasH, adjustments);

  const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => (result ? resolve(result) : reject(new Error('Image encoding failed.'))),
      mimeType,
      format === 'jpg' ? jpegQuality : undefined
    );
  });

  return new Uint8Array(await blob.arrayBuffer());
}

async function resolveImageBytes(
  page: ImagePageItem,
  settings: ExportSettings,
  drawWidthPts: number,
  drawHeightPts: number,
  assetFetcher: AssetFetcher
): Promise<{ bytes: Uint8Array; format: 'png' | 'jpg' }> {
  const raw = page.rawBytes ?? (await assetFetcher(page.src));
  const nativePng = isPngBytes(raw);
  const nativeJpg = isJpegBytes(raw);
  const compression = settings.compression ?? (settings.preserveLosslessBytes ? 'lossless' : 'high');

  // Preserve original bytes with zero recompression whenever lossless mode is active,
  // rotation is 0, no crop/filter is applied, and format is natively supported by PDF (PNG or JPEG).
  if (
    compression === 'lossless' &&
    settings.preserveLosslessBytes &&
    page.rotation === 0 &&
    !hasActiveCrop(page.crop) &&
    isDefaultAdjustments(page.adjustments) &&
    (nativePng || nativeJpg)
  ) {
    return { bytes: raw, format: nativePng ? 'png' : 'jpg' };
  }

  // Otherwise, if running in browser, rasterize cleanly at target DPI / compression
  if (typeof document !== 'undefined') {
    const effectiveDpi =
      compression === 'balanced'
        ? Math.min(settings.dpi, 200)
        : compression === 'compact'
        ? Math.min(settings.dpi, 150)
        : settings.dpi;
    const format: 'png' | 'jpg' = compression === 'lossless' ? 'png' : 'jpg';
    const jpegQuality =
      compression === 'high' ? 0.9 : compression === 'balanced' ? 0.75 : 0.55;

    const targetW = Math.max(1, Math.round((drawWidthPts / 72) * effectiveDpi));
    const targetH = Math.max(1, Math.round((drawHeightPts / 72) * effectiveDpi));
    const encodedBytes = await rasterizeImage(
      page.src,
      targetW,
      targetH,
      page.rotation,
      page.crop,
      page.adjustments,
      format,
      jpegQuality
    );
    return { bytes: encodedBytes, format };
  }

  if (nativePng) return { bytes: raw, format: 'png' };
  if (nativeJpg) return { bytes: raw, format: 'jpg' };
  throw new Error(`Unsupported image format in non-DOM environment: ${page.fileName}`);
}

export interface GeneratedPdfOutput {
  bytes: Uint8Array;
  pageCount: number;
}

export async function generatePdfDocument(
  pages: DocumentPage[],
  settings: ExportSettings,
  assetFetcher: AssetFetcher = defaultAssetFetcher
): Promise<GeneratedPdfOutput> {
  if (pages.length === 0) {
    throw new Error('Add at least one image, file, or text snippet before exporting.');
  }

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(settings.filename.replace(/\.pdf$/i, ''));
  pdfDoc.setCreator('Monolith Press');
  pdfDoc.setProducer('Monolith Press Lossless PDF Engine');

  const fontMap: Record<TextFontFamily, { regular: PDFFont; bold: PDFFont }> = {
    sans: {
      regular: await pdfDoc.embedFont(StandardFonts.Helvetica),
      bold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    },
    serif: {
      regular: await pdfDoc.embedFont(StandardFonts.TimesRoman),
      bold: await pdfDoc.embedFont(StandardFonts.TimesRomanBold),
    },
    mono: {
      regular: await pdfDoc.embedFont(StandardFonts.Courier),
      bold: await pdfDoc.embedFont(StandardFonts.CourierBold),
    },
  };

  const paperFill =
    settings.paperTone === 'archival-ivory' ? rgb(0.985, 0.982, 0.972) : rgb(1, 1, 1);
  const inkPrimary = rgb(0.06, 0.06, 0.07);
  const inkMuted = rgb(0.42, 0.42, 0.45);
  const marginsPts = getMarginsPts(settings.margins);
  const hasAnyMargin =
    marginsPts.top > 0 || marginsPts.right > 0 || marginsPts.bottom > 0 || marginsPts.left > 0;
  const footerReserve = settings.showPageNumbers ? 22 : 0;

  let runningPageNumber = 0;

  for (const item of pages) {
    if (item.kind === 'pdf') {
      const sourceDoc = await PDFDocument.load(item.rawBytes);
      if (settings.paperSize === 'fit-content' && !hasAnyMargin && !settings.showPageNumbers) {
        const [copied] = await pdfDoc.copyPages(sourceDoc, [item.sourcePageIndex]);
        pdfDoc.addPage(copied);
        runningPageNumber += 1;
        continue;
      }

      const dims = getPageDimensionsPts(item, settings);
      const pdfPage = pdfDoc.addPage([dims.width, dims.height]);
      runningPageNumber += 1;

      pdfPage.drawRectangle({
        x: 0,
        y: 0,
        width: dims.width,
        height: dims.height,
        color: paperFill,
      });

      const sourcePage = sourceDoc.getPage(item.sourcePageIndex);
      if (sourcePage.node.normalizedEntries().Contents) {
        const [embeddedPage] = await pdfDoc.embedPdf(sourceDoc, [item.sourcePageIndex]);
        const usableW = Math.max(1, dims.width - marginsPts.left - marginsPts.right);
        const usableH = Math.max(1, dims.height - marginsPts.top - marginsPts.bottom - footerReserve);
        const scale = Math.min(
          usableW / Math.max(1, embeddedPage.width),
          usableH / Math.max(1, embeddedPage.height)
        );
        const drawW = embeddedPage.width * scale;
        const drawH = embeddedPage.height * scale;
        const x = marginsPts.left + (usableW - drawW) / 2;
        const topY = marginsPts.top + (usableH - drawH) / 2;
        const pdfY = dims.height - topY - drawH;

        pdfPage.drawPage(embeddedPage, {
          x,
          y: pdfY,
          width: drawW,
          height: drawH,
        });
      }

      if (settings.showPageNumbers) {
        const numLabel = `${runningPageNumber}`;
        const numFont = fontMap.mono.regular;
        const numWidth = numFont.widthOfTextAtSize(numLabel, 8.5);
        pdfPage.drawText(numLabel, {
          x: dims.width - Math.max(marginsPts.right, 18) - numWidth,
          y: Math.max(10, Math.min(marginsPts.bottom * 0.45, 18)),
          size: 8.5,
          font: numFont,
          color: inkMuted,
        });
      }
      continue;
    }

    if (item.kind === 'image') {
      const dims = getPageDimensionsPts(item, settings);
      const pdfPage = pdfDoc.addPage([dims.width, dims.height]);
      runningPageNumber += 1;

      const captionClean = sanitizeWinAnsi(item.caption.trim());
      const captionReserve = captionClean ? 22 : 0;

      const placement = computeImagePlacement(
        item.naturalWidth,
        item.naturalHeight,
        dims.width,
        dims.height,
        marginsPts,
        settings.imageFitMode,
        settings.dpi,
        item.rotation,
        footerReserve + captionReserve,
        item.crop
      );

      const isEdgeToEdge =
        placement.x <= 0.1 &&
        placement.y <= 0.1 &&
        Math.abs(placement.width - dims.width) <= 0.2 &&
        Math.abs(placement.height - dims.height) <= 0.2;

      if (!isEdgeToEdge) {
        pdfPage.drawRectangle({
          x: 0,
          y: 0,
          width: dims.width,
          height: dims.height,
          color: paperFill,
        });
      }

      const { bytes, format } = await resolveImageBytes(
        item,
        settings,
        placement.width,
        placement.height,
        assetFetcher
      );
      const embedded = format === 'png' ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);

      const pdfY = dims.height - placement.y - placement.height;

      pdfPage.drawImage(embedded, {
        x: placement.x,
        y: pdfY,
        width: placement.width,
        height: placement.height,
      });

      if (captionClean) {
        const captionFont = fontMap.sans.regular;
        const captionSize = 9;
        const captionWidth = captionFont.widthOfTextAtSize(captionClean, captionSize);
        const captionX = Math.max(marginsPts.left, (dims.width - captionWidth) / 2);
        const captionY = Math.max(12, pdfY - 14);
        pdfPage.drawText(captionClean, {
          x: captionX,
          y: captionY,
          size: captionSize,
          font: captionFont,
          color: inkMuted,
        });
      }

      if (settings.showPageNumbers) {
        const numLabel = `${runningPageNumber}`;
        const numFont = fontMap.mono.regular;
        const numWidth = numFont.widthOfTextAtSize(numLabel, 8.5);
        pdfPage.drawText(numLabel, {
          x: dims.width - Math.max(marginsPts.right, 18) - numWidth,
          y: Math.max(10, Math.min(marginsPts.bottom * 0.45, 18)),
          size: 8.5,
          font: numFont,
          color: inkMuted,
        });
      }
      continue;
    }

    // Text snippet page(s) — pure vector typography with automatic multi-page flow (zero clipping)
    const dims = getPageDimensionsPts(item, settings);
    const textMargins = getEffectiveTextMarginsPts(marginsPts);
    const usableW = Math.max(48, dims.width - textMargins.left - textMargins.right);
    const usableH = Math.max(48, dims.height - textMargins.top - textMargins.bottom - footerReserve);
    const fonts = fontMap[item.fontFamily];
    const headingSize = Math.round(item.fontSize * 1.65);
    const headingLeading = headingSize * 1.25;
    const bodyLeading = item.fontSize * item.lineHeight;
    const headingGap = item.heading.trim() ? headingSize * 0.85 : 0;

    const textInk =
      item.inkColor === 'cobalt'
        ? rgb(0.11, 0.24, 0.56)
        : item.inkColor === 'emerald'
        ? rgb(0.08, 0.34, 0.23)
        : item.inkColor === 'terracotta'
        ? rgb(0.58, 0.22, 0.14)
        : inkPrimary;

    const cleanHeading = sanitizeWinAnsi(item.heading);
    const cleanBody = sanitizeWinAnsi(item.body);

    const paginated = paginateTextSnippet(
      { ...item, heading: cleanHeading, body: cleanBody },
      usableW,
      usableH,
      (str) => fonts.bold.widthOfTextAtSize(str, headingSize),
      (str) => fonts.regular.widthOfTextAtSize(str, item.fontSize)
    );

    for (const sheet of paginated) {
      const pdfPage = pdfDoc.addPage([dims.width, dims.height]);
      runningPageNumber += 1;

      pdfPage.drawRectangle({
        x: 0,
        y: 0,
        width: dims.width,
        height: dims.height,
        color: paperFill,
      });

      let cursorTopDown = textMargins.top;

      for (const hLine of sheet.headingLines) {
        const lineW = fonts.bold.widthOfTextAtSize(hLine, headingSize);
        let drawX = textMargins.left;
        if (item.alignment === 'center') drawX = textMargins.left + (usableW - lineW) / 2;
        if (item.alignment === 'right') drawX = textMargins.left + (usableW - lineW);

        cursorTopDown += headingSize;
        const pdfY = dims.height - cursorTopDown;
        pdfPage.drawText(hLine, {
          x: Math.max(textMargins.left, drawX),
          y: pdfY,
          size: headingSize,
          font: fonts.bold,
          color: textInk,
        });
        cursorTopDown += headingLeading - headingSize;
      }

      if (sheet.headingLines.length > 0) {
        cursorTopDown += headingGap * 0.65;
        const ruleY = dims.height - cursorTopDown;
        pdfPage.drawLine({
          start: { x: textMargins.left, y: ruleY },
          end: { x: dims.width - textMargins.right, y: ruleY },
          thickness: 0.6,
          color: rgb(0.84, 0.84, 0.86),
        });
        cursorTopDown += headingGap * 0.5;
      }

      for (const bLine of sheet.bodyLines) {
        cursorTopDown += item.fontSize;
        if (bLine.length > 0) {
          const lineW = fonts.regular.widthOfTextAtSize(bLine, item.fontSize);
          let drawX = textMargins.left;
          if (item.alignment === 'center') drawX = textMargins.left + (usableW - lineW) / 2;
          if (item.alignment === 'right') drawX = textMargins.left + (usableW - lineW);

          const pdfY = dims.height - cursorTopDown;
          pdfPage.drawText(bLine, {
            x: Math.max(textMargins.left, drawX),
            y: pdfY,
            size: item.fontSize,
            font: fonts.regular,
            color: textInk,
          });
        }
        cursorTopDown += bodyLeading - item.fontSize;
      }

      if (settings.showPageNumbers) {
        const numLabel = `${runningPageNumber}`;
        const numFont = fontMap.mono.regular;
        const numWidth = numFont.widthOfTextAtSize(numLabel, 8.5);
        pdfPage.drawText(numLabel, {
          x: dims.width - Math.max(textMargins.right, 18) - numWidth,
          y: Math.max(10, Math.min(textMargins.bottom * 0.45, 18)),
          size: 8.5,
          font: numFont,
          color: inkMuted,
        });
      }
    }
  }

  const bytes = await pdfDoc.save({ useObjectStreams: false });
  return {
    bytes,
    pageCount: pdfDoc.getPageCount(),
  };
}
