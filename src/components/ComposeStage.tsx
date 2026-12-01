import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crop,
  ImagePlus,
  RotateCcw,
  RotateCw,
  Ruler,
  SlidersHorizontal,
  Type,
  Upload,
  Wand2,
} from 'lucide-react';
import type {
  DocumentPage,
  ExportSettings,
  ImageAdjustments,
  ImageFilterPreset,
  TextAlignment,
  TextFontFamily,
  TextInkColor,
} from '../types/pdf';
import {
  DEFAULT_IMAGE_ADJUSTMENTS,
  hasActiveCrop,
  isDefaultAdjustments,
  rotateCropRect,
} from '../utils/imageProcessing';
import { getPageDimensionsPts } from '../utils/pdfLayout';
import { ImageCropModal } from './ImageCropModal';
import { IosSegmentedControl, IosSlider } from './ios/IosControls';
import { PageSheetCanvas } from './PageSheetCanvas';

interface ComposeStageProps {
  page: DocumentPage | null;
  pageIndex: number;
  totalPages: number;
  settings: ExportSettings;
  showGuides: boolean;
  cropModalOpen: boolean;
  onCropModalOpenChange: (open: boolean) => void;
  filtersOpen: boolean;
  onFiltersOpenChange: (open: boolean) => void;
  onToggleGuides: () => void;
  onUpdatePage: (updated: DocumentPage) => void;
  onApplyAdjustmentsToAll: (adjustments: ImageAdjustments) => void;
  onStepPage: (delta: number) => void;
  onUploadFiles: (files: FileList | File[]) => void;
  onTriggerUpload: () => void;
  onOpenTextModal: () => void;
}

const INK_OPTIONS: { id: TextInkColor; label: string; swatch: string }[] = [
  { id: 'ink', label: 'Ink', swatch: '#111113' },
  { id: 'cobalt', label: 'Cobalt', swatch: '#1C3D8F' },
  { id: 'emerald', label: 'Forest', swatch: '#14573B' },
  { id: 'terracotta', label: 'Rust', swatch: '#943824' },
];

export function ComposeStage({
  page,
  pageIndex,
  totalPages,
  settings,
  showGuides,
  cropModalOpen,
  onCropModalOpenChange,
  filtersOpen,
  onFiltersOpenChange,
  onToggleGuides,
  onUpdatePage,
  onApplyAdjustmentsToAll,
  onStepPage,
  onUploadFiles,
  onTriggerUpload,
  onOpenTextModal,
}: ComposeStageProps) {
  const [textEditorOpen, setTextEditorOpen] = useState(true);
  const [isDropActive, setIsDropActive] = useState(false);
  const [stageSize, setStageSize] = useState({ width: 720, height: 640 });
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [page?.id]);

  if (!page) {
    return (
      <section
        aria-label="Document upload workspace"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault();
            setIsDropActive(true);
          }
        }}
        onDragLeave={() => setIsDropActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDropActive(false);
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            onUploadFiles(e.dataTransfer.files);
          }
        }}
        className="ios-glass studio-stage-surface flex flex-1 min-w-0 flex-col items-center justify-center rounded-[22px] p-5 sm:p-8 text-center"
      >
        <div
          className={`ios-glass-elevated relative w-full max-w-[440px] rounded-[26px] p-7 sm:p-9 transition-all duration-200 ${
            isDropActive ? 'border-white/55 scale-[1.015]' : ''
          }`}
        >
          {/* Monolith Press Brand Emblem */}
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center overflow-hidden rounded-[18px] bg-[#131518] border border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]">
            <img
              src="/logo.png"
              alt="Monolith Press"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="mt-2 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onTriggerUpload}
              className="ios-primary-button inline-flex min-h-[42px] items-center gap-2 rounded-[12px] px-5 py-2.5 text-[13px] font-semibold whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Upload</span>
            </button>
            <button
              type="button"
              onClick={onOpenTextModal}
              className="ios-glass-button inline-flex min-h-[42px] items-center gap-2 rounded-[12px] px-4 py-2.5 text-[13px] font-medium text-white whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
            >
              <Type className="h-4 w-4" aria-hidden="true" />
              <span>Text</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  const dims = getPageDimensionsPts(page, settings);
  const aspect = dims.width / Math.max(1, dims.height);

  const sidePanelVisible =
    (page.kind === 'text' && textEditorOpen) || (page.kind === 'image' && filtersOpen);

  const availW = Math.max(
    220,
    Math.floor(
      sidePanelVisible && stageSize.width >= 960
        ? stageSize.width - 390
        : stageSize.width - 40
    )
  );
  const availH = Math.max(240, Math.floor(stageSize.height - 96));
  const widthFromHeight = Math.floor(availH * aspect);
  const previewWidthPx = Math.max(180, Math.min(availW, widthFromHeight, 680));

  const currentAdj =
    page.kind === 'image' ? page.adjustments ?? DEFAULT_IMAGE_ADJUSTMENTS : DEFAULT_IMAGE_ADJUSTMENTS;
  const imageHasFilters = page.kind === 'image' && !isDefaultAdjustments(page.adjustments);
  const imageHasCrop = page.kind === 'image' && hasActiveCrop(page.crop);

  return (
    <section
      aria-label="Active page canvas"
      className="ios-glass studio-stage-surface relative flex flex-1 min-w-0 flex-col rounded-[22px] overflow-hidden"
    >
      {/* Floating iOS Glass Canvas Dock */}
      <div className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-1 z-10">
        <div className="ios-glass-dock inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 min-w-0">
          {totalPages > 1 && (
            <>
              <button
                type="button"
                disabled={pageIndex <= 0}
                onClick={() => onStepPage(-1)}
                aria-label="Previous page"
                title="Previous"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-zinc-200 hover:bg-white/15 disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={pageIndex >= totalPages - 1}
                onClick={() => onStepPage(1)}
                aria-label="Next page"
                title="Next"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-zinc-200 hover:bg-white/15 disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </>
          )}
          <span className="font-mono-tabular text-[12px] font-semibold text-white whitespace-nowrap px-0.5">
            {pageIndex + 1} / {totalPages}
          </span>
        </div>

        {/* Minimal Icon-Only Floating Tools */}
        <div className="ios-glass-dock inline-flex items-center gap-1 rounded-full p-1 shrink-0">
          <button
            type="button"
            onClick={onTriggerUpload}
            aria-label="Add files"
            title="Add files"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-200 hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleGuides}
            aria-pressed={showGuides}
            aria-label="Toggle margin guides"
            title="Margin guides"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
              showGuides ? 'bg-white text-zinc-950' : 'text-zinc-200 hover:bg-white/15 hover:text-white'
            }`}
          >
            <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {page.kind === 'image' && (
            <>
              <button
                type="button"
                onClick={() =>
                  onUpdatePage({
                    ...page,
                    rotation: (((page.rotation + 270) % 360) as 0 | 90 | 180 | 270),
                    crop: rotateCropRect(page.crop, 270),
                  })
                }
                aria-label="Rotate 90 degrees counter-clockwise"
                title="Rotate -90°"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-200 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdatePage({
                    ...page,
                    rotation: (((page.rotation + 90) % 360) as 0 | 90 | 180 | 270),
                    crop: rotateCropRect(page.crop, 90),
                  })
                }
                aria-label="Rotate 90 degrees clockwise"
                title="Rotate +90°"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-200 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onCropModalOpenChange(true)}
                aria-pressed={imageHasCrop}
                aria-label="Crop image"
                title="Crop"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
                  imageHasCrop
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-200 hover:bg-white/15 hover:text-white'
                }`}
              >
                <Crop className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onFiltersOpenChange(!filtersOpen)}
                aria-pressed={filtersOpen}
                aria-label="Scan and image filters"
                title="Filters"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
                  filtersOpen || imageHasFilters
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-200 hover:bg-white/15 hover:text-white'
                }`}
              >
                <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          )}

          {page.kind === 'text' && (
            <button
              type="button"
              onClick={() => setTextEditorOpen((v) => !v)}
              aria-pressed={textEditorOpen}
              aria-label="Toggle text editor"
              title="Text editor"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
                textEditorOpen
                  ? 'bg-white text-zinc-950'
                  : 'text-zinc-200 hover:bg-white/15 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Frameless Canvas Stage */}
      <div
        ref={stageRef}
        className="monochrome-scroll flex-1 overflow-auto px-4 py-3 flex items-center justify-center"
      >
        <div
          className={`mx-auto flex items-center justify-center gap-5 ${
            sidePanelVisible ? 'flex-col xl:flex-row xl:items-start' : 'flex-col'
          }`}
        >
          <div className="flex flex-col items-center gap-3">
            <PageSheetCanvas
              page={page}
              settings={settings}
              displayWidthPx={previewWidthPx}
              showGuides={showGuides}
              pageNumber={pageIndex + 1}
            />
          </div>

          {/* Image Scan & Tone Adjustments */}
          {page.kind === 'image' && filtersOpen && (
            <div className="ios-glass-elevated w-full max-w-[340px] xl:w-[280px] shrink-0 rounded-[18px] p-4 space-y-3.5">
              <IosSegmentedControl<ImageFilterPreset>
                ariaLabel="Filter preset"
                value={currentAdj.preset}
                onChange={(preset) =>
                  onUpdatePage({
                    ...page,
                    adjustments: { ...currentAdj, preset },
                  })
                }
                options={[
                  { value: 'none', label: 'None' },
                  { value: 'scan', label: 'Scan' },
                  { value: 'grayscale', label: 'Gray' },
                  { value: 'magic', label: 'Enhance' },
                ]}
              />

              <IosSlider
                id="image-brightness"
                label="Brightness"
                value={currentAdj.brightness}
                min={-50}
                max={50}
                step={1}
                displayValue={
                  currentAdj.brightness > 0
                    ? `+${currentAdj.brightness}`
                    : `${currentAdj.brightness}`
                }
                onChange={(brightness) =>
                  onUpdatePage({
                    ...page,
                    adjustments: { ...currentAdj, brightness },
                  })
                }
              />

              <IosSlider
                id="image-contrast"
                label="Contrast"
                value={currentAdj.contrast}
                min={-50}
                max={50}
                step={1}
                displayValue={
                  currentAdj.contrast > 0 ? `+${currentAdj.contrast}` : `${currentAdj.contrast}`
                }
                onChange={(contrast) =>
                  onUpdatePage({
                    ...page,
                    adjustments: { ...currentAdj, contrast },
                  })
                }
              />

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePage({
                      ...page,
                      adjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
                    })
                  }
                  className="ios-glass-button rounded-[10px] py-1.5 text-[11.5px] font-medium text-zinc-200 cursor-pointer"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => onApplyAdjustmentsToAll(currentAdj)}
                  className="ios-glass-button rounded-[10px] py-1.5 text-[11.5px] font-medium text-white cursor-pointer"
                >
                  Apply All
                </button>
              </div>
            </div>
          )}

          {/* Inline Text Composer */}
          {page.kind === 'text' && textEditorOpen && (
            <div className="ios-glass-elevated w-full max-w-[400px] xl:w-[320px] shrink-0 rounded-[18px] p-4 space-y-3.5">
              <input
                id="edit-text-heading"
                aria-label="Heading"
                type="text"
                value={page.heading}
                onChange={(e) =>
                  onUpdatePage({
                    ...page,
                    heading: e.target.value,
                    title: e.target.value.trim() || 'Text Page',
                  })
                }
                placeholder="Heading"
                className="ios-glass-recessed w-full rounded-[10px] px-3 py-2 text-[13px] text-white outline-none focus:border-white/40 placeholder:text-zinc-500"
              />

              <textarea
                id="edit-text-body"
                aria-label="Text"
                rows={6}
                value={page.body}
                placeholder="Text..."
                onChange={(e) => onUpdatePage({ ...page, body: e.target.value })}
                className="ios-glass-recessed monochrome-scroll w-full rounded-[10px] px-3 py-2 text-[13px] leading-relaxed text-white outline-none focus:border-white/40 placeholder:text-zinc-500 resize-y"
              />

              <IosSegmentedControl<TextFontFamily>
                ariaLabel="Typeface"
                value={page.fontFamily}
                onChange={(fontFamily) => onUpdatePage({ ...page, fontFamily })}
                options={[
                  { value: 'serif', label: 'Serif' },
                  { value: 'sans', label: 'Sans' },
                  { value: 'mono', label: 'Mono' },
                ]}
              />

              <IosSegmentedControl<TextAlignment>
                ariaLabel="Alignment"
                value={page.alignment}
                onChange={(alignment) => onUpdatePage({ ...page, alignment })}
                options={[
                  { value: 'left', label: 'Left' },
                  { value: 'center', label: 'Center' },
                  { value: 'right', label: 'Right' },
                ]}
              />

              <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Ink color">
                {INK_OPTIONS.map((opt) => {
                  const active = (page.inkColor ?? 'ink') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-label={opt.label}
                      title={opt.label}
                      aria-pressed={active}
                      onClick={() => onUpdatePage({ ...page, inkColor: opt.id })}
                      className={`flex items-center justify-center rounded-[9px] py-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-zinc-950'
                          : 'ios-glass-button text-zinc-300 hover:text-white'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: opt.swatch }}
                        className="h-3.5 w-3.5 rounded-full border border-white/40 shrink-0"
                      />
                    </button>
                  );
                })}
              </div>

              <IosSlider
                id="text-font-size"
                label="Size"
                value={page.fontSize}
                min={9}
                max={22}
                step={1}
                displayValue={`${page.fontSize} pt`}
                onChange={(fontSize) => onUpdatePage({ ...page, fontSize })}
              />

              <IosSlider
                id="text-line-height"
                label="Leading"
                value={Math.round(page.lineHeight * 100)}
                min={120}
                max={200}
                step={5}
                displayValue={`${page.lineHeight.toFixed(2)}×`}
                onChange={(val) => onUpdatePage({ ...page, lineHeight: val / 100 })}
              />
            </div>
          )}
        </div>
      </div>

      {page.kind === 'image' && (
        <ImageCropModal
          open={cropModalOpen}
          page={page}
          onClose={() => onCropModalOpenChange(false)}
          onApply={(crop) => onUpdatePage({ ...page, crop })}
        />
      )}
    </section>
  );
}
