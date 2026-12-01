import React, { useEffect, useState } from 'react';
import { FileText, ImageOff } from 'lucide-react';
import type { DocumentPage, ExportSettings, PaginatedTextPage } from '../types/pdf';
import { buildCssFilterString } from '../utils/imageProcessing';
import {
  computeImagePlacement,
  getEffectiveTextMarginsPts,
  getMarginsPts,
  getPageDimensionsPts,
  paginateTextSnippet,
} from '../utils/pdfLayout';
import { renderPdfPagePreview } from '../utils/pdfPreview';

interface PageSheetCanvasProps {
  page: DocumentPage;
  settings: ExportSettings;
  displayWidthPx: number;
  showGuides?: boolean;
  pageNumber?: number;
  textSheetOverride?: PaginatedTextPage;
  compact?: boolean;
}

export function PageSheetCanvas({
  page,
  settings,
  displayWidthPx,
  showGuides = false,
  pageNumber,
  textSheetOverride,
  compact = false,
}: PageSheetCanvasProps) {
  const [imgError, setImgError] = useState(false);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    setImgError(false);
  }, [page.id]);

  useEffect(() => {
    if (page.kind !== 'pdf') {
      setPdfPreviewUrl(null);
      return;
    }
    let cancelled = false;
    renderPdfPagePreview(page.id, page.rawBytes, page.sourcePageIndex, compact ? 240 : 1000).then(
      (url) => {
        if (!cancelled) setPdfPreviewUrl(url);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [page, compact]);

  const dims = getPageDimensionsPts(page, settings);
  const scale = displayWidthPx / dims.width;
  const displayHeightPx = dims.height * scale;
  const rawMarginsPts = getMarginsPts(settings.margins);
  const effectiveMarginsPts =
    page.kind === 'text' ? getEffectiveTextMarginsPts(rawMarginsPts) : rawMarginsPts;
  const footerReserve = settings.showPageNumbers ? 22 : 0;

  const hasAnyMargin =
    effectiveMarginsPts.top > 0 ||
    effectiveMarginsPts.right > 0 ||
    effectiveMarginsPts.bottom > 0 ||
    effectiveMarginsPts.left > 0;

  const isFramelessImage =
    page.kind === 'image' &&
    (settings.paperSize === 'fit-content' || settings.paperSize === 'uniform-width') &&
    !hasAnyMargin &&
    !page.caption.trim() &&
    !settings.showPageNumbers;

  const paperBg = isFramelessImage
    ? 'transparent'
    : settings.paperTone === 'archival-ivory'
    ? '#FBF9F5'
    : '#FFFFFF';

  const mTopPx = effectiveMarginsPts.top * scale;
  const mRightPx = effectiveMarginsPts.right * scale;
  const mBottomPx = effectiveMarginsPts.bottom * scale;
  const mLeftPx = effectiveMarginsPts.left * scale;

  const renderContent = () => {
    if (page.kind === 'image') {
      const captionReserve = page.caption.trim() ? 22 : 0;
      const placement = computeImagePlacement(
        page.naturalWidth,
        page.naturalHeight,
        dims.width,
        dims.height,
        rawMarginsPts,
        settings.imageFitMode,
        settings.dpi,
        page.rotation,
        footerReserve + captionReserve,
        page.crop
      );

      const boxLeft = placement.x * scale;
      const boxTop = placement.y * scale;
      const boxW = placement.width * scale;
      const boxH = placement.height * scale;
      const isSideways = page.rotation === 90 || page.rotation === 270;
      const crop = page.crop ?? { x: 0, y: 0, width: 1, height: 1 };
      const fullRotW = boxW / Math.max(0.01, crop.width);
      const fullRotH = boxH / Math.max(0.01, crop.height);
      const offsetLeft = -(crop.x / Math.max(0.01, crop.width)) * boxW;
      const offsetTop = -(crop.y / Math.max(0.01, crop.height)) * boxH;
      const filterCss = buildCssFilterString(page.adjustments);

      return (
        <>
          <div
            style={{
              left: `${boxLeft}px`,
              top: `${boxTop}px`,
              width: `${boxW}px`,
              height: `${boxH}px`,
            }}
            className="absolute overflow-hidden"
          >
            {imgError ? (
              <div className="flex h-full w-full flex-col items-center justify-center bg-zinc-900 text-zinc-400 p-2 text-center">
                <ImageOff className="h-5 w-5" aria-hidden="true" />
              </div>
            ) : (
              <div
                style={{
                  left: `${offsetLeft}px`,
                  top: `${offsetTop}px`,
                  width: `${fullRotW}px`,
                  height: `${fullRotH}px`,
                }}
                className="relative"
              >
                <img
                  src={page.src}
                  alt={page.title}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  style={{
                    filter: filterCss === 'none' ? undefined : filterCss,
                    transform: page.rotation
                      ? `translate(-50%, -50%) rotate(${page.rotation}deg)`
                      : 'translate(-50%, -50%)',
                    width: isSideways ? `${fullRotH}px` : `${fullRotW}px`,
                    height: isSideways ? `${fullRotW}px` : `${fullRotH}px`,
                    maxWidth: 'none',
                  }}
                  className="absolute left-1/2 top-1/2 object-contain select-none pointer-events-none block"
                />
              </div>
            )}
          </div>

          {!compact && page.caption.trim() && (
            <div
              style={{
                left: `${mLeftPx}px`,
                right: `${mRightPx}px`,
                top: `${boxTop + boxH + 5 * scale}px`,
                fontSize: `${Math.max(7, 9 * scale)}px`,
              }}
              className="absolute text-center text-zinc-600 leading-tight truncate"
            >
              {page.caption}
            </div>
          )}
        </>
      );
    }

    if (page.kind === 'text') {
      const usableW = Math.max(48, dims.width - effectiveMarginsPts.left - effectiveMarginsPts.right);
      const usableH = Math.max(
        48,
        dims.height - effectiveMarginsPts.top - effectiveMarginsPts.bottom - footerReserve
      );
      const sheets = textSheetOverride
        ? [textSheetOverride]
        : paginateTextSnippet(page, usableW, usableH);
      const currentSheet = sheets[0];

      const fontClass =
        page.fontFamily === 'serif'
          ? 'font-editorial'
          : page.fontFamily === 'mono'
          ? 'font-mono-tabular'
          : '';
      const alignClass =
        page.alignment === 'center'
          ? 'text-center'
          : page.alignment === 'right'
          ? 'text-right'
          : 'text-left';

      const inkHex =
        page.inkColor === 'cobalt'
          ? '#1C3D8F'
          : page.inkColor === 'emerald'
          ? '#14573B'
          : page.inkColor === 'terracotta'
          ? '#943824'
          : '#111113';

      const headingPx = Math.max(compact ? 4 : 8, Math.round(page.fontSize * 1.65) * scale);
      const bodyPx = Math.max(compact ? 3 : 6, page.fontSize * scale);

      return (
        <div
          style={{
            left: `${mLeftPx}px`,
            right: `${mRightPx}px`,
            top: `${mTopPx}px`,
            bottom: `${mBottomPx + footerReserve * scale}px`,
            color: inkHex,
          }}
          className={`absolute overflow-hidden ${fontClass} ${alignClass}`}
        >
          {currentSheet.headingLines.length > 0 && (
            <div
              style={{
                fontSize: `${headingPx}px`,
                lineHeight: 1.25,
                marginBottom: `${Math.max(3, page.fontSize * 0.85 * scale)}px`,
                paddingBottom: `${Math.max(2, page.fontSize * 0.45 * scale)}px`,
              }}
              className="font-semibold tracking-[-0.015em] border-b border-zinc-200"
            >
              {currentSheet.headingLines.join(' ')}
            </div>
          )}

          <div
            style={{
              fontSize: `${bodyPx}px`,
              lineHeight: page.lineHeight,
            }}
          >
            {currentSheet.bodyLines.map((line, i) => (
              <div key={i} className={line === '' ? 'h-[0.75em]' : 'whitespace-pre-wrap break-words'}>
                {line}
              </div>
            ))}
          </div>
        </div>
      );
    }

    // PDF page (real rendered preview when available, fallback placeholder while loading)
    const pdfUsableW = Math.max(1, dims.width - rawMarginsPts.left - rawMarginsPts.right);
    const pdfUsableH = Math.max(
      1,
      dims.height - rawMarginsPts.top - rawMarginsPts.bottom - footerReserve
    );
    const pdfFitScale = Math.min(
      pdfUsableW / Math.max(1, page.widthPts),
      pdfUsableH / Math.max(1, page.heightPts)
    );
    const drawW = page.widthPts * pdfFitScale * scale;
    const drawH = page.heightPts * pdfFitScale * scale;
    const drawLeft = (rawMarginsPts.left + (pdfUsableW - page.widthPts * pdfFitScale) / 2) * scale;
    const drawTop = (rawMarginsPts.top + (pdfUsableH - page.heightPts * pdfFitScale) / 2) * scale;

    if (pdfPreviewUrl) {
      return (
        <div
          style={{
            left: `${drawLeft}px`,
            top: `${drawTop}px`,
            width: `${drawW}px`,
            height: `${drawH}px`,
          }}
          className="absolute overflow-hidden bg-white"
        >
          <img
            src={pdfPreviewUrl}
            alt={page.title}
            className="h-full w-full object-contain select-none pointer-events-none block"
          />
        </div>
      );
    }

    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-zinc-50 text-zinc-900">
        <div className="flex flex-col items-center gap-2 max-w-[85%]">
          <FileText className={compact ? 'h-5 w-5 text-zinc-700' : 'h-9 w-9 text-zinc-800'} aria-hidden="true" />
          <p className={`font-semibold text-zinc-950 truncate max-w-full ${compact ? 'text-[8px]' : 'text-[13px]'}`}>
            {page.fileName}
          </p>
          {!compact && (
            <p className="font-mono-tabular text-[11px] text-zinc-600">
              Page {page.sourcePageIndex + 1}
            </p>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      data-testid="paper-sheet"
      data-frameless={isFramelessImage ? 'true' : 'false'}
      style={{
        width: `${displayWidthPx}px`,
        height: `${displayHeightPx}px`,
        backgroundColor: paperBg,
      }}
      className="relative shrink-0 overflow-hidden sheet-elevation select-none"
    >
      {renderContent()}

      {settings.showPageNumbers && pageNumber !== undefined && !compact && (
        <div
          style={{
            right: `${Math.max(mRightPx, 18 * scale)}px`,
            bottom: `${Math.max(8 * scale, Math.min(mBottomPx * 0.4, 16 * scale))}px`,
            fontSize: `${Math.max(7, 8.5 * scale)}px`,
          }}
          className="font-mono-tabular absolute text-zinc-500 pointer-events-none"
        >
          {pageNumber}
        </div>
      )}

      {showGuides && hasAnyMargin && (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div
            style={{
              top: `${mTopPx}px`,
              right: `${mRightPx}px`,
              bottom: `${mBottomPx}px`,
              left: `${mLeftPx}px`,
            }}
            className="absolute border border-dashed border-zinc-900/45"
          >
            <span className="absolute -top-[1px] -left-[1px] h-2.5 w-2.5 border-t border-l border-zinc-950/75" />
            <span className="absolute -top-[1px] -right-[1px] h-2.5 w-2.5 border-t border-r border-zinc-950/75" />
            <span className="absolute -bottom-[1px] -left-[1px] h-2.5 w-2.5 border-b border-l border-zinc-950/75" />
            <span className="absolute -bottom-[1px] -right-[1px] h-2.5 w-2.5 border-b border-r border-zinc-950/75" />
          </div>
        </div>
      )}
    </div>
  );
}
