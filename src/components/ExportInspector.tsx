import React from 'react';
import type {
  CompressionPreset,
  ExportSettings,
  ImageFitMode,
  MarginsConfig,
  MarginUnit,
  Orientation,
  PaperSizeId,
} from '../types/pdf';
import { DPI_PRESETS, convertMarginValue } from '../utils/pdfLayout';
import {
  IosNumberInput,
  IosSegmentedControl,
  IosSlider,
  IosToggle,
} from './ios/IosControls';

interface ExportInspectorProps {
  settings: ExportSettings;
  onChange: (next: ExportSettings) => void;
}

const PAPER_OPTIONS: { value: PaperSizeId; label: string }[] = [
  { value: 'uniform-width', label: 'Uniform' },
  { value: 'a4', label: 'A4' },
  { value: 'letter', label: 'Letter' },
  { value: 'legal', label: 'Legal' },
  { value: 'a3', label: 'A3' },
  { value: 'fit-content', label: 'Original' },
];

const MARGIN_PRESETS_MM: { label: string; valueMm: number }[] = [
  { label: '0', valueMm: 0 },
  { label: '8', valueMm: 8 },
  { label: '16', valueMm: 16 },
  { label: '28', valueMm: 28 },
];

export function ExportInspector({ settings, onChange }: ExportInspectorProps) {
  const updateMargins = (partial: Partial<MarginsConfig>) => {
    onChange({
      ...settings,
      margins: { ...settings.margins, ...partial },
    });
  };

  const handleMarginEdgeChange = (edge: 'top' | 'right' | 'bottom' | 'left', nextVal: number) => {
    if (settings.margins.linked) {
      updateMargins({ top: nextVal, right: nextVal, bottom: nextVal, left: nextVal });
    } else {
      updateMargins({ [edge]: nextVal });
    }
  };

  const handleUnitChange = (nextUnit: MarginUnit) => {
    const prev = settings.margins;
    if (prev.unit === nextUnit) return;
    updateMargins({
      unit: nextUnit,
      top: convertMarginValue(prev.top, prev.unit, nextUnit),
      right: convertMarginValue(prev.right, prev.unit, nextUnit),
      bottom: convertMarginValue(prev.bottom, prev.unit, nextUnit),
      left: convertMarginValue(prev.left, prev.unit, nextUnit),
    });
  };

  const applyMarginPreset = (mmValue: number) => {
    const converted = convertMarginValue(mmValue, 'mm', settings.margins.unit);
    updateMargins({
      top: converted,
      right: converted,
      bottom: converted,
      left: converted,
      linked: true,
    });
  };

  const maxMarginForUnit =
    settings.margins.unit === 'in' ? 3 : settings.margins.unit === 'mm' ? 80 : 220;
  const stepForUnit = settings.margins.unit === 'in' ? 0.1 : 1;

  return (
    <aside
      aria-label="Export settings"
      className="ios-glass flex w-full flex-1 lg:flex-initial lg:w-[264px] xl:w-[296px] shrink-0 flex-col rounded-[22px] overflow-hidden"
    >
      <div className="monochrome-scroll flex-1 overflow-y-auto p-4 space-y-5">
        {/* DPI & Compression */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[12px] font-semibold text-zinc-200">DPI</h3>
            <span className="font-mono-tabular text-[11.5px] text-zinc-400">{settings.dpi}</span>
          </div>

          <IosSegmentedControl
            ariaLabel="DPI presets"
            value={settings.dpi}
            onChange={(dpi) => onChange({ ...settings, dpi })}
            options={DPI_PRESETS.map((d) => ({ value: d, label: `${d}` }))}
          />

          <IosSlider
            id="dpi-slider"
            ariaLabel="Custom DPI"
            value={settings.dpi}
            min={72}
            max={600}
            step={1}
            onChange={(dpi) => onChange({ ...settings, dpi })}
          />

          <div className="pt-1">
            <IosSegmentedControl<CompressionPreset>
              ariaLabel="Compression quality"
              value={settings.compression}
              onChange={(compression) =>
                onChange({
                  ...settings,
                  compression,
                  preserveLosslessBytes: compression === 'lossless',
                })
              }
              options={[
                { value: 'lossless', label: 'Original' },
                { value: 'high', label: 'High' },
                { value: 'balanced', label: 'Medium' },
                { value: 'compact', label: 'Small' },
              ]}
            />
          </div>
        </section>

        <hr className="border-white/[0.08]" />

        {/* Margins */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[12px] font-semibold text-zinc-200">Margins</h3>
            <div className="w-[116px]">
              <IosSegmentedControl<MarginUnit>
                ariaLabel="Margin unit"
                value={settings.margins.unit}
                onChange={handleUnitChange}
                options={[
                  { value: 'mm', label: 'mm' },
                  { value: 'in', label: 'in' },
                  { value: 'pt', label: 'pt' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {MARGIN_PRESETS_MM.map((preset) => {
              const targetInUnit = convertMarginValue(
                preset.valueMm,
                'mm',
                settings.margins.unit
              );
              const isPresetActive =
                settings.margins.top === targetInUnit &&
                settings.margins.right === targetInUnit &&
                settings.margins.bottom === targetInUnit &&
                settings.margins.left === targetInUnit;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyMarginPreset(preset.valueMm)}
                  aria-label={`Set ${targetInUnit} ${settings.margins.unit} margins`}
                  className={`font-mono-tabular rounded-[9px] py-1.5 text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isPresetActive
                      ? 'bg-white text-zinc-950 font-semibold'
                      : 'ios-glass-button text-zinc-300 hover:text-white'
                  }`}
                >
                  {targetInUnit}
                </button>
              );
            })}
          </div>

          <IosToggle
            id="link-margins"
            label="Link"
            checked={settings.margins.linked}
            onChange={(linked) => {
              if (linked) {
                const base = settings.margins.top;
                updateMargins({ linked: true, top: base, right: base, bottom: base, left: base });
              } else {
                updateMargins({ linked: false });
              }
            }}
          />

          <div className="grid grid-cols-2 gap-2">
            <IosNumberInput
              id="margin-top"
              label="Top"
              value={settings.margins.top}
              min={0}
              max={maxMarginForUnit}
              step={stepForUnit}
              onChange={(val) => handleMarginEdgeChange('top', val)}
            />
            <IosNumberInput
              id="margin-right"
              label="Right"
              value={settings.margins.right}
              min={0}
              max={maxMarginForUnit}
              step={stepForUnit}
              onChange={(val) => handleMarginEdgeChange('right', val)}
            />
            <IosNumberInput
              id="margin-bottom"
              label="Bottom"
              value={settings.margins.bottom}
              min={0}
              max={maxMarginForUnit}
              step={stepForUnit}
              onChange={(val) => handleMarginEdgeChange('bottom', val)}
            />
            <IosNumberInput
              id="margin-left"
              label="Left"
              value={settings.margins.left}
              min={0}
              max={maxMarginForUnit}
              step={stepForUnit}
              onChange={(val) => handleMarginEdgeChange('left', val)}
            />
          </div>
        </section>

        <hr className="border-white/[0.08]" />

        {/* Page */}
        <section className="space-y-3">
          <h3 className="text-[12px] font-semibold text-zinc-200">Page</h3>

          <select
            id="paper-size-select"
            aria-label="Page format"
            value={settings.paperSize}
            onChange={(e) => onChange({ ...settings, paperSize: e.target.value as PaperSizeId })}
            className="ios-glass-recessed w-full rounded-[10px] px-3 py-2 text-[12.5px] text-white outline-none focus:border-white/40 cursor-pointer"
          >
            {PAPER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-zinc-950 text-white">
                {opt.label}
              </option>
            ))}
          </select>

          {settings.paperSize !== 'fit-content' && settings.paperSize !== 'uniform-width' && (
            <>
              <IosSegmentedControl<Orientation>
                ariaLabel="Orientation"
                value={settings.orientation}
                onChange={(orientation) => onChange({ ...settings, orientation })}
                options={[
                  { value: 'auto', label: 'Auto' },
                  { value: 'portrait', label: 'Portrait' },
                  { value: 'landscape', label: 'Landscape' },
                ]}
              />

              <IosSegmentedControl<ImageFitMode>
                ariaLabel="Scaling"
                value={settings.imageFitMode}
                onChange={(imageFitMode) => onChange({ ...settings, imageFitMode })}
                options={[
                  { value: 'contain', label: 'Fit' },
                  { value: 'original-if-fits', label: 'Actual' },
                ]}
              />
            </>
          )}
        </section>

        <hr className="border-white/[0.08]" />

        {/* Output */}
        <section className="space-y-3">
          <input
            id="export-filename"
            aria-label="Output filename"
            type="text"
            value={settings.filename}
            onChange={(e) => onChange({ ...settings, filename: e.target.value })}
            placeholder="document.pdf"
            className="ios-glass-recessed w-full rounded-[10px] px-3 py-2 text-[12.5px] text-white outline-none focus:border-white/40 placeholder:text-zinc-500"
          />

          <IosToggle
            id="show-page-numbers"
            label="Page Numbers"
            checked={settings.showPageNumbers}
            onChange={(showPageNumbers) => onChange({ ...settings, showPageNumbers })}
          />
        </section>
      </div>
    </aside>
  );
}
