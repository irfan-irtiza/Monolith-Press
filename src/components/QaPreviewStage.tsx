import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  File,
  Loader2,
  Ruler,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  DocumentPage,
  ExportSettings,
  PaginatedTextPage,
  QaLayoutMode,
} from '../types/pdf';
import {
  getEffectiveTextMarginsPts,
  getMarginsPts,
  getPageDimensionsPts,
  paginateTextSnippet,
} from '../utils/pdfLayout';
import { PageSheetCanvas } from './PageSheetCanvas';

interface QaPreviewStageProps {
  pages: DocumentPage[];
  settings: ExportSettings;
  onExport: () => void;
  onTriggerUpload: () => void;
  isExporting: boolean;
}

interface ExpandedOutputSheet {
  sheetNumber: number;
  sourcePage: DocumentPage;
  textSheet?: PaginatedTextPage;
}

export function QaPreviewStage({
  pages,
  settings,
  onExport,
  onTriggerUpload,
  isExporting,
}: QaPreviewStageProps) {
  const [layoutMode, setLayoutMode] = useState<QaLayoutMode>('single');
  const [zoom, setZoom] = useState<number>(1);
  const [showGuides, setShowGuides] = useState<boolean>(false);
  const [activeSheetIdx, setActiveSheetIdx] = useState<number>(0);
  const [viewportSize, setViewportSize] = useState({ width: 800, height: 640 });
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setViewportSize({ width: rect.width, height: rect.height });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [pages.length]);

  const expandedSheets = useMemo<ExpandedOutputSheet[]>(() => {
    const result: ExpandedOutputSheet[] = [];
    const marginsPts = getMarginsPts(settings.margins);
    const textMargins = getEffectiveTextMarginsPts(marginsPts);
    const footerReserve = settings.showPageNumbers ? 22 : 0;

    for (const page of pages) {
      if (page.kind === 'text') {
        const dims = getPageDimensionsPts(page, settings);
        const usableW = Math.max(48, dims.width - textMargins.left - textMargins.right);
        const usableH = Math.max(
          48,
          dims.height - textMargins.top - textMargins.bottom - footerReserve
        );
        const paginated = paginateTextSnippet(page, usableW, usableH);
        for (const sheet of paginated) {
          result.push({
            sheetNumber: result.length + 1,
            sourcePage: page,
            textSheet: sheet,
          });
        }
      } else {
        result.push({
          sheetNumber: result.length + 1,
          sourcePage: page,
        });
      }
    }
    return result;
  }, [pages, settings]);

  useEffect(() => {
    if (activeSheetIdx >= expandedSheets.length) {
      setActiveSheetIdx(Math.max(0, expandedSheets.length - 1));
    }
  }, [activeSheetIdx, expandedSheets.length]);

  const effectiveLayoutMode: QaLayoutMode = viewportSize.width < 680 ? 'single' : layoutMode;
  const stepAmount = effectiveLayoutMode === 'spread' ? 2 : 1;
  const currentSheet = expandedSheets[activeSheetIdx] ?? null;
  const nextSheet =
    effectiveLayoutMode === 'spread' ? expandedSheets[activeSheetIdx + 1] ?? null : null;

  const activeDims = currentSheet
    ? getPageDimensionsPts(currentSheet.sourcePage, settings)
    : null;

  const sheetAspect = activeDims
    ? activeDims.width / Math.max(1, activeDims.height)
    : 0.707;
  const availH = Math.max(240, Math.floor(viewportSize.height - 84));
  const widthFromH = Math.floor(availH * sheetAspect);

  const fitBaseWidth =
    effectiveLayoutMode === 'spread'
      ? Math.min(390, widthFromH, Math.max(220, Math.floor((viewportSize.width - 88) / 2)))
      : Math.min(540, widthFromH, Math.max(220, Math.floor(viewportSize.width - 40)));
  const renderedSheetWidth = Math.round(fitBaseWidth * zoom);

  return (
    <section
      aria-label="Quality assurance preview"
      className="ios-glass studio-stage-surface relative flex flex-1 min-w-0 flex-col rounded-[22px] overflow-hidden"
    >
      {expandedSheets.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <button
            type="button"
            onClick={onTriggerUpload}
            className="ios-primary-button inline-flex min-h-[40px] items-center gap-2 rounded-[11px] px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload</span>
          </button>
        </div>
      ) : (
        <>
          {/* Minimal Floating Icon Controls */}
          <div className="flex flex-wrap items-center justify-end gap-2 px-3.5 pt-3 pb-1 z-10">

            <div className="ios-glass-dock inline-flex items-center gap-1 rounded-full p-1">
              <div className="hidden sm:inline-flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setLayoutMode('single')}
                  aria-pressed={effectiveLayoutMode === 'single'}
                  aria-label="Single page view"
                  title="Single"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
                    effectiveLayoutMode === 'single'
                      ? 'bg-white text-zinc-950'
                      : 'text-zinc-300 hover:bg-white/15 hover:text-white'
                  }`}
                >
                  <File className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLayoutMode('spread');
                    if (activeSheetIdx % 2 === 1) setActiveSheetIdx(Math.max(0, activeSheetIdx - 1));
                  }}
                  aria-pressed={effectiveLayoutMode === 'spread'}
                  aria-label="Two-page spread view"
                  title="Spread"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
                    effectiveLayoutMode === 'spread'
                      ? 'bg-white text-zinc-950'
                      : 'text-zinc-300 hover:bg-white/15 hover:text-white'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowGuides((g) => !g)}
                aria-pressed={showGuides}
                aria-label="Toggle margin guides"
                title="Guides"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
                  showGuides
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-300 hover:bg-white/15 hover:text-white'
                }`}
              >
                <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-white/15" />

              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))}
                aria-label="Zoom out"
                title="Zoom out"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-200 hover:bg-white/15 cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                aria-label="Reset zoom to 100%"
                title="Reset zoom"
                className="font-mono-tabular px-1.5 text-[11.5px] text-zinc-200 hover:text-white cursor-pointer"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.5, Math.round((z + 0.25) * 100) / 100))}
                aria-label="Zoom in"
                title="Zoom in"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-200 hover:bg-white/15 cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-white/15 hidden sm:block" />

              <button
                type="button"
                onClick={onExport}
                disabled={isExporting}
                aria-label="Export verified PDF"
                title="Export PDF"
                className="ios-primary-button hidden sm:inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold cursor-pointer disabled:opacity-40"
              >
                {isExporting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Export</span>
              </button>
            </div>
          </div>

          {/* Frameless Inspection Stage */}
          <div
            ref={viewportRef}
            data-testid="qa-preview-viewport"
            className="monochrome-scroll flex-1 overflow-auto p-4 sm:p-6"
          >
            <div className="mx-auto flex min-h-full w-max items-center justify-center gap-4 sm:gap-6">
              {currentSheet && (
                <PageSheetCanvas
                  page={currentSheet.sourcePage}
                  settings={settings}
                  displayWidthPx={renderedSheetWidth}
                  showGuides={showGuides}
                  pageNumber={currentSheet.sheetNumber}
                  textSheetOverride={currentSheet.textSheet}
                />
              )}

              {nextSheet && (
                <PageSheetCanvas
                  page={nextSheet.sourcePage}
                  settings={settings}
                  displayWidthPx={renderedSheetWidth}
                  showGuides={showGuides}
                  pageNumber={nextSheet.sheetNumber}
                  textSheetOverride={nextSheet.textSheet}
                />
              )}
            </div>
          </div>

          {/* Floating Bottom Page Stepper Dock */}
          <div className="flex items-center justify-center px-4 pb-3 pt-1">
            <div className="ios-glass-dock inline-flex items-center gap-1.5 rounded-full p-1">
              <button
                type="button"
                disabled={activeSheetIdx === 0}
                onClick={() => setActiveSheetIdx((idx) => Math.max(0, idx - stepAmount))}
                aria-label="Previous QA page"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white hover:bg-white/15 disabled:opacity-25 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="font-mono-tabular min-w-[60px] text-center text-[12px] text-zinc-200">
                {activeSheetIdx + 1}
                {nextSheet ? `–${activeSheetIdx + 2}` : ''} / {expandedSheets.length}
              </span>
              <button
                type="button"
                disabled={activeSheetIdx + stepAmount >= expandedSheets.length}
                onClick={() =>
                  setActiveSheetIdx((idx) =>
                    Math.min(expandedSheets.length - 1, idx + stepAmount)
                  )
                }
                aria-label="Next QA page"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white hover:bg-white/15 disabled:opacity-25 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
