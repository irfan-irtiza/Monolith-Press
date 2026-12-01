import type {
  DocumentPage,
  ExportSettings,
  ImageAdjustments,
  ImageCropRect,
  ImageFitMode,
  ImagePageItem,
  ImagePlacement,
  MarginsConfig,
  MarginsPts,
  MarginUnit,
  PageQualityAudit,
  PaginatedTextPage,
  PaperSizeId,
  TextFontFamily,
  TextPageItem,
} from '../types/pdf';
import { rotateCropRect } from './imageProcessing';

const PT_PER_INCH = 72;
const MM_PER_INCH = 25.4;
const PT_PER_MM = PT_PER_INCH / MM_PER_INCH;

export const PAPER_SIZES_PT: Record<
  Exclude<PaperSizeId, 'fit-content' | 'uniform-width'>,
  { width: number; height: number; label: string }
> = {
  a4: { width: 595.28, height: 841.89, label: 'A4 (210 × 297 mm)' },
  letter: { width: 612, height: 792, label: 'US Letter (8.5 × 11 in)' },
  legal: { width: 612, height: 1008, label: 'US Legal (8.5 × 14 in)' },
  a3: { width: 841.89, height: 1190.55, label: 'A3 (297 × 420 mm)' },
};

export const DPI_PRESETS = [72, 150, 300, 600] as const;

export const DEFAULT_EXPORT_SETTINGS: ExportSettings = {
  filename: 'document.pdf',
  dpi: 300,
  preserveLosslessBytes: true,
  compression: 'lossless',
  paperSize: 'uniform-width',
  orientation: 'auto',
  margins: {
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    unit: 'mm',
    linked: true,
  },
  imageFitMode: 'contain',
  showPageNumbers: false,
  paperTone: 'pure-white',
};

export function toPoints(value: number, unit: MarginUnit): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  switch (unit) {
    case 'mm':
      return value * PT_PER_MM;
    case 'in':
      return value * PT_PER_INCH;
    case 'pt':
      return value;
  }
}

export function fromPoints(pts: number, unit: MarginUnit): number {
  if (!Number.isFinite(pts) || pts < 0) return 0;
  switch (unit) {
    case 'mm':
      return pts / PT_PER_MM;
    case 'in':
      return pts / PT_PER_INCH;
    case 'pt':
      return pts;
  }
}

export function convertMarginValue(value: number, fromUnit: MarginUnit, toUnit: MarginUnit): number {
  if (fromUnit === toUnit) return value;
  const pts = toPoints(value, fromUnit);
  const converted = fromPoints(pts, toUnit);
  const precision = toUnit === 'in' ? 100 : 10;
  return Math.round(converted * precision) / precision;
}

export function getMarginsPts(margins: MarginsConfig): MarginsPts {
  return {
    top: toPoints(margins.top, margins.unit),
    right: toPoints(margins.right, margins.unit),
    bottom: toPoints(margins.bottom, margins.unit),
    left: toPoints(margins.left, margins.unit),
  };
}

/**
 * Text pages need readable breathing room even when default document margins are 0
 * (which keeps image pages 100% frameless edge-to-edge).
 */
export function getEffectiveTextMarginsPts(marginsPts: MarginsPts): MarginsPts {
  if (
    marginsPts.top === 0 &&
    marginsPts.right === 0 &&
    marginsPts.bottom === 0 &&
    marginsPts.left === 0
  ) {
    return { top: 40, right: 40, bottom: 40, left: 40 };
  }
  return marginsPts;
}

export function formatDimension(pts: number, unit: MarginUnit): string {
  const value = fromPoints(pts, unit);
  if (unit === 'in') return `${value.toFixed(2)} in`;
  if (unit === 'mm') return `${Math.round(value)} mm`;
  return `${Math.round(value)} pt`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getEffectiveImageDimensions(
  page: Pick<ImagePageItem, 'naturalWidth' | 'naturalHeight' | 'rotation' | 'crop'>
): { width: number; height: number } {
  const isRotated = page.rotation === 90 || page.rotation === 270;
  const rotW = Math.max(1, isRotated ? page.naturalHeight : page.naturalWidth);
  const rotH = Math.max(1, isRotated ? page.naturalWidth : page.naturalHeight);
  const cropW = page.crop ? Math.max(0.01, page.crop.width) : 1;
  const cropH = page.crop ? Math.max(0.01, page.crop.height) : 1;
  return {
    width: Math.max(1, rotW * cropW),
    height: Math.max(1, rotH * cropH),
  };
}

export function getPageDimensionsPts(
  page: DocumentPage | null,
  settings: ExportSettings
): { width: number; height: number } {
  const marginsPts = getMarginsPts(settings.margins);

  if (settings.paperSize === 'fit-content') {
    if (page && page.kind === 'pdf') {
      return { width: page.widthPts, height: page.heightPts };
    }
    if (page && page.kind === 'image') {
      const eff = getEffectiveImageDimensions(page);
      const safeDpi = Math.max(72, settings.dpi);
      const imgW = (eff.width / safeDpi) * PT_PER_INCH;
      const imgH = (eff.height / safeDpi) * PT_PER_INCH;
      return {
        width: imgW + marginsPts.left + marginsPts.right,
        height: imgH + marginsPts.top + marginsPts.bottom,
      };
    }
    const base = PAPER_SIZES_PT.a4;
    return settings.orientation === 'landscape'
      ? { width: base.height, height: base.width }
      : { width: base.width, height: base.height };
  }

  if (settings.paperSize === 'uniform-width') {
    const a4W = PAPER_SIZES_PT.a4.width;
    const usableW = Math.max(72, a4W - marginsPts.left - marginsPts.right);
    if (page && page.kind === 'image') {
      const eff = getEffectiveImageDimensions(page);
      const imgH = usableW * (eff.height / eff.width);
      return {
        width: a4W,
        height: imgH + marginsPts.top + marginsPts.bottom,
      };
    }
    if (page && page.kind === 'pdf') {
      const scaledH = usableW * (page.heightPts / Math.max(1, page.widthPts));
      return {
        width: a4W,
        height: scaledH + marginsPts.top + marginsPts.bottom,
      };
    }
    return { width: PAPER_SIZES_PT.a4.width, height: PAPER_SIZES_PT.a4.height };
  }

  const base = PAPER_SIZES_PT[settings.paperSize];
  let isLandscape = settings.orientation === 'landscape';
  if (settings.orientation === 'auto' && page) {
    if (page.kind === 'image') {
      const eff = getEffectiveImageDimensions(page);
      isLandscape = eff.width > eff.height;
    } else if (page.kind === 'pdf') {
      isLandscape = page.widthPts > page.heightPts;
    }
  }

  return isLandscape
    ? { width: base.height, height: base.width }
    : { width: base.width, height: base.height };
}

/**
 * Computes exact non-cropping placement of an image within a page's safe margin rect.
 * When margins are 0 and paperSize is fit-content or uniform-width, places the image 100% edge-to-edge.
 */
export function computeImagePlacement(
  naturalWidth: number,
  naturalHeight: number,
  pageWidthPts: number,
  pageHeightPts: number,
  marginsPts: MarginsPts,
  fitMode: ImageFitMode,
  targetDpi: number,
  rotation: 0 | 90 | 180 | 270 = 0,
  reserveFooterPts = 0,
  crop?: ImageCropRect
): ImagePlacement {
  const isRotated = rotation === 90 || rotation === 270;
  const rotW = Math.max(1, isRotated ? naturalHeight : naturalWidth);
  const rotH = Math.max(1, isRotated ? naturalWidth : naturalHeight);
  const srcW = Math.max(1, rotW * (crop ? Math.max(0.01, crop.width) : 1));
  const srcH = Math.max(1, rotH * (crop ? Math.max(0.01, crop.height) : 1));

  const usableWidth = Math.max(1, pageWidthPts - marginsPts.left - marginsPts.right);
  const usableHeight = Math.max(1, pageHeightPts - marginsPts.top - marginsPts.bottom - reserveFooterPts);
  const marginOverflow =
    marginsPts.left + marginsPts.right >= pageWidthPts - 1 ||
    marginsPts.top + marginsPts.bottom + reserveFooterPts >= pageHeightPts - 1;

  const aspect = srcW / srcH;
  const boxAspect = usableWidth / usableHeight;

  let drawW: number;
  let drawH: number;

  if (fitMode === 'original-if-fits') {
    const safeDpi = Math.max(72, targetDpi);
    const nativePtsW = (srcW / safeDpi) * PT_PER_INCH;
    const nativePtsH = (srcH / safeDpi) * PT_PER_INCH;
    if (nativePtsW <= usableWidth + 0.01 && nativePtsH <= usableHeight + 0.01) {
      drawW = nativePtsW;
      drawH = nativePtsH;
    } else if (aspect > boxAspect) {
      drawW = usableWidth;
      drawH = usableWidth / aspect;
    } else {
      drawH = usableHeight;
      drawW = usableHeight * aspect;
    }
  } else {
    if (aspect > boxAspect) {
      drawW = usableWidth;
      drawH = usableWidth / aspect;
    } else {
      drawH = usableHeight;
      drawW = usableHeight * aspect;
    }
  }

  const x = marginsPts.left + (usableWidth - drawW) / 2;
  const y = marginsPts.top + (usableHeight - drawH) / 2;

  const effectiveDpiX = srcW / (drawW / PT_PER_INCH);
  const effectiveDpiY = srcH / (drawH / PT_PER_INCH);
  const effectiveDpi = Math.round(Math.min(effectiveDpiX, effectiveDpiY));

  const isClipped = drawW > usableWidth + 0.05 || drawH > usableHeight + 0.05;
  const meetsTargetDpi = effectiveDpi >= Math.round(targetDpi * 0.85);

  return {
    x,
    y,
    width: drawW,
    height: drawH,
    usableWidth,
    usableHeight,
    effectiveDpi,
    isClipped,
    meetsTargetDpi,
    marginOverflow,
  };
}

function approxCharWidthFactor(fontFamily: TextFontFamily): number {
  switch (fontFamily) {
    case 'mono':
      return 0.62;
    case 'serif':
      return 0.54;
    case 'sans':
    default:
      return 0.56;
  }
}

export function wrapTextToLines(
  text: string,
  maxWidthPts: number,
  fontSizePt: number,
  fontFamily: TextFontFamily,
  measureWidth?: (str: string) => number
): string[] {
  const safeMaxWidth = Math.max(fontSizePt * 2, maxWidthPts);
  const measure =
    measureWidth ?? ((str: string) => str.length * fontSizePt * approxCharWidthFactor(fontFamily));

  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (para.trim().length === 0) {
      lines.push('');
      continue;
    }

    const words = para.split(/\s+/).filter(Boolean);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (measure(candidate) <= safeMaxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) {
          lines.push(currentLine);
          currentLine = '';
        }
        // Handle single very long word by splitting characters so nothing ever clips horizontally
        if (measure(word) > safeMaxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (measure(chunk + ch) > safeMaxWidth && chunk.length > 0) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          currentLine = chunk;
        } else {
          currentLine = word;
        }
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }
  }

  return lines;
}

/**
 * Automatically paginates a text snippet across 1 or more PDF pages so text is never clipped at page bottom.
 */
export function paginateTextSnippet(
  page: Pick<TextPageItem, 'heading' | 'body' | 'fontFamily' | 'fontSize' | 'lineHeight'>,
  usableWidthPts: number,
  usableHeightPts: number,
  measureHeading?: (str: string) => number,
  measureBody?: (str: string) => number
): PaginatedTextPage[] {
  const headingFontSize = Math.round(page.fontSize * 1.65);
  const headingLeading = headingFontSize * 1.25;
  const bodyLeading = page.fontSize * page.lineHeight;
  const headingGap = page.heading.trim() ? headingFontSize * 0.85 : 0;

  const headingLines = page.heading.trim()
    ? wrapTextToLines(page.heading.trim(), usableWidthPts, headingFontSize, page.fontFamily, measureHeading)
    : [];

  const bodyLines = wrapTextToLines(page.body, usableWidthPts, page.fontSize, page.fontFamily, measureBody);

  const safeUsableHeight = Math.max(bodyLeading * 2, usableHeightPts);
  const pages: PaginatedTextPage[] = [];

  let bodyCursor = 0;
  let pageOffset = 0;

  while (bodyCursor < bodyLines.length || pageOffset === 0) {
    const isFirst = pageOffset === 0;
    const currentHeading = isFirst ? headingLines : [];
    const usedByHeading =
      currentHeading.length > 0 ? currentHeading.length * headingLeading + headingGap : 0;
    const availableForBody = Math.max(bodyLeading, safeUsableHeight - usedByHeading);
    const maxBodyLines = Math.max(1, Math.floor(availableForBody / bodyLeading));

    const slice = bodyLines.slice(bodyCursor, bodyCursor + maxBodyLines);
    pages.push({
      pageOffset,
      headingLines: currentHeading,
      bodyLines: slice,
    });

    bodyCursor += maxBodyLines;
    pageOffset += 1;

    if (bodyLines.length === 0) break;
  }

  return pages;
}

export function reorderPages<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function movePageByDelta<T extends { id: string }>(items: T[], id: string, delta: number): T[] {
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) return items;
  const target = Math.max(0, Math.min(items.length - 1, index + delta));
  return reorderPages(items, index, target);
}

export function duplicatePageItem(pages: DocumentPage[], id: string, newId: string): DocumentPage[] {
  const index = pages.findIndex((p) => p.id === id);
  if (index === -1) return pages;
  const original = pages[index];
  const clone: DocumentPage = {
    ...original,
    id: newId,
    title: `${original.title} (Copy)`,
  };
  const next = [...pages];
  next.splice(index + 1, 0, clone);
  return next;
}

export function removePageItem(pages: DocumentPage[], id: string): DocumentPage[] {
  return pages.filter((p) => p.id !== id);
}

export function sortPagesByName(pages: DocumentPage[]): DocumentPage[] {
  return [...pages].sort((a, b) =>
    a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' })
  );
}

export function reversePages(pages: DocumentPage[]): DocumentPage[] {
  return [...pages].reverse();
}

export function rotateAllImagePages(
  pages: DocumentPage[],
  deltaDeg: 90 | 270
): DocumentPage[] {
  return pages.map((page) => {
    if (page.kind !== 'image') return page;
    return {
      ...page,
      rotation: ((page.rotation + deltaDeg) % 360) as 0 | 90 | 180 | 270,
      crop: rotateCropRect(page.crop, deltaDeg),
    };
  });
}

export function applyAdjustmentsToAllImages(
  pages: DocumentPage[],
  adjustments: ImageAdjustments
): DocumentPage[] {
  return pages.map((page) => {
    if (page.kind !== 'image') return page;
    return {
      ...page,
      adjustments: { ...adjustments },
    };
  });
}

export function computePageQualityAudit(
  page: DocumentPage,
  settings: ExportSettings
): PageQualityAudit {
  const dims = getPageDimensionsPts(page, settings);
  const marginsPts = getMarginsPts(settings.margins);
  const footerReserve = settings.showPageNumbers ? 22 : 0;
  const outputWidthPx = Math.round((dims.width / PT_PER_INCH) * settings.dpi);
  const outputHeightPx = Math.round((dims.height / PT_PER_INCH) * settings.dpi);
  const notes: string[] = [];

  if (page.kind === 'image') {
    const captionReserve = page.caption.trim() ? 22 : 0;
    const placement = computeImagePlacement(
      page.naturalWidth,
      page.naturalHeight,
      dims.width,
      dims.height,
      marginsPts,
      settings.imageFitMode,
      settings.dpi,
      page.rotation,
      footerReserve + captionReserve,
      page.crop
    );

    const status: 'pass' | 'warning' =
      placement.marginOverflow || placement.isClipped || !placement.meetsTargetDpi ? 'warning' : 'pass';

    if (placement.marginOverflow) {
      notes.push('Margins exceed available page area; reduce margins to preserve framing.');
    } else {
      notes.push('Aspect ratio locked inside margin frame — zero edge cropping.');
    }

    if (!placement.meetsTargetDpi) {
      notes.push(
        `Source image renders at ${placement.effectiveDpi} effective DPI (target ${settings.dpi} DPI). Consider smaller page format or wider margins for print density.`
      );
    } else {
      notes.push(`Effective print density ${placement.effectiveDpi} DPI satisfies ${settings.dpi} DPI target.`);
    }

    return {
      pageId: page.id,
      status,
      effectiveDpi: placement.effectiveDpi,
      targetDpi: settings.dpi,
      pageWidthPts: dims.width,
      pageHeightPts: dims.height,
      outputWidthPx,
      outputHeightPx,
      derivedPdfPages: 1,
      marginSafe: !placement.marginOverflow && !placement.isClipped,
      losslessLabel: settings.preserveLosslessBytes
        ? 'Original Native Bytes (Lossless)'
        : `Normalized PNG @ ${settings.dpi} DPI`,
      summary:
        status === 'pass'
          ? `Pass · ${placement.effectiveDpi} DPI · No Crop`
          : `Check · ${placement.effectiveDpi} DPI`,
      notes,
    };
  }

  if (page.kind === 'text') {
    const textMargins = getEffectiveTextMarginsPts(marginsPts);
    const usableW = Math.max(40, dims.width - textMargins.left - textMargins.right);
    const usableH = Math.max(40, dims.height - textMargins.top - textMargins.bottom - footerReserve);
    const marginOverflow =
      textMargins.left + textMargins.right >= dims.width - 40 ||
      textMargins.top + textMargins.bottom + footerReserve >= dims.height - 40;
    const paginated = paginateTextSnippet(page, usableW, usableH);

    notes.push('Rendered as pure PDF vector typography (infinite crispness at any DPI).');
    if (paginated.length > 1) {
      notes.push(`Long text auto-flows cleanly across ${paginated.length} PDF pages with zero clipping.`);
    } else {
      notes.push('Text fits cleanly within configured page margins.');
    }
    if (marginOverflow) {
      notes.push('Margins are extremely wide; narrow text column applied.');
    }

    return {
      pageId: page.id,
      status: marginOverflow ? 'warning' : 'pass',
      effectiveDpi: null,
      targetDpi: settings.dpi,
      pageWidthPts: dims.width,
      pageHeightPts: dims.height,
      outputWidthPx,
      outputHeightPx,
      derivedPdfPages: paginated.length,
      marginSafe: !marginOverflow,
      losslessLabel: 'Vector Typography (Infinite DPI)',
      summary:
        paginated.length > 1
          ? `Pass · Vector · Auto-flows ${paginated.length} pages`
          : 'Pass · Vector · Margin Safe',
      notes,
    };
  }

  // PDF source passthrough
  notes.push(
    `Original PDF page ${page.sourcePageIndex + 1} of ${page.sourcePageCount} copied directly via lossless stream passthrough.`
  );

  return {
    pageId: page.id,
    status: 'pass',
    effectiveDpi: null,
    targetDpi: settings.dpi,
    pageWidthPts: dims.width,
    pageHeightPts: dims.height,
    outputWidthPx,
    outputHeightPx,
    derivedPdfPages: 1,
    marginSafe: true,
    losslessLabel: 'PDF Stream Passthrough (Lossless)',
    summary: 'Pass · Lossless PDF Passthrough',
    notes,
  };
}
