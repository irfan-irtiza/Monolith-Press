import React from 'react';

interface IosToggleProps {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function IosToggle({ id, label, description, checked, onChange }: IosToggleProps) {
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-[13px] font-medium text-zinc-100 cursor-pointer leading-snug">
          {label}
        </label>
        {description && (
          <p className="text-[11px] text-zinc-400 leading-snug mt-0.5">{description}</p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-[26px] w-[44px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer ${
          checked
            ? 'bg-white border border-white'
            : 'bg-white/15 border border-white/15 hover:bg-white/20'
        }`}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none block h-[20px] w-[20px] rounded-full shadow-md transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            checked ? 'translate-x-[18px] bg-[#0B0B0D]' : 'translate-x-0 bg-white'
          }`}
        />
      </button>
    </div>
  );
}

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
}

interface IosSegmentedControlProps<T extends string | number> {
  ariaLabel: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
}

export function IosSegmentedControl<T extends string | number>({
  ariaLabel,
  options,
  value,
  onChange,
  size = 'sm',
}: IosSegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="ios-glass-recessed inline-flex w-full items-center gap-0.5 rounded-[11px] p-[3px]"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`flex-1 whitespace-nowrap shrink-0 rounded-[8px] font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-white cursor-pointer ${
              size === 'sm' ? 'px-2.5 py-1.5 text-[12px]' : 'px-3.5 py-2 text-[13px]'
            } ${
              active
                ? 'bg-white text-zinc-950 shadow-[0_2px_8px_rgba(0,0,0,0.35)] font-semibold'
                : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

interface IosSliderProps {
  id: string;
  label?: string;
  ariaLabel?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  displayValue?: string;
  onChange: (value: number) => void;
}

export function IosSlider({
  id,
  label,
  ariaLabel,
  value,
  min,
  max,
  step = 1,
  displayValue,
  onChange,
}: IosSliderProps) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return (
    <div className="space-y-2">
      {(label || displayValue) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <label htmlFor={id} className="text-[12px] font-medium text-zinc-300">
              {label}
            </label>
          )}
          {displayValue && (
            <span className="font-mono-tabular text-[12px] text-white font-medium">
              {displayValue}
            </span>
          )}
        </div>
      )}
      <input
        id={id}
        type="range"
        aria-label={ariaLabel ?? label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="ios-slider w-full"
        style={{
          background: `linear-gradient(to right, #ffffff 0%, #ffffff ${pct}%, rgba(255,255,255,0.18) ${pct}%, rgba(255,255,255,0.18) 100%)`,
        }}
      />
    </div>
  );
}

interface IosNumberInputProps {
  id: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unitLabel?: string;
  onChange: (value: number) => void;
}

export function IosNumberInput({
  id,
  label,
  value,
  min = 0,
  max = 200,
  step = 1,
  unitLabel,
  onChange,
}: IosNumberInputProps) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-[11px] font-medium text-zinc-400">
        {label}
      </label>
      <div className="ios-glass-recessed flex items-center rounded-[10px] px-2.5 py-1.5 focus-within:border-white/40 transition-colors">
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          step={step}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => {
            const parsed = parseFloat(e.target.value);
            if (!Number.isNaN(parsed)) {
              onChange(Math.max(min, Math.min(max, parsed)));
            }
          }}
          className="font-mono-tabular w-full bg-transparent text-[13px] text-white outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        {unitLabel && (
          <span className="font-mono-tabular ml-1 text-[11px] text-zinc-400 select-none">
            {unitLabel}
          </span>
        )}
      </div>
    </div>
  );
}
