import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { TextAlignment, TextFontFamily, TextInkColor, TextPageItem } from '../types/pdf';
import { IosSegmentedControl } from './ios/IosControls';

interface TextSnippetModalProps {
  open: boolean;
  onClose: () => void;
  onAddSnippet: (item: TextPageItem) => void;
}

const INK_OPTIONS: { id: TextInkColor; label: string; swatch: string }[] = [
  { id: 'ink', label: 'Ink', swatch: '#111113' },
  { id: 'cobalt', label: 'Cobalt', swatch: '#1C3D8F' },
  { id: 'emerald', label: 'Forest', swatch: '#14573B' },
  { id: 'terracotta', label: 'Rust', swatch: '#943824' },
];

export function TextSnippetModal({ open, onClose, onAddSnippet }: TextSnippetModalProps) {
  const [heading, setHeading] = useState('');
  const [body, setBody] = useState('');
  const [fontFamily, setFontFamily] = useState<TextFontFamily>('serif');
  const [alignment, setAlignment] = useState<TextAlignment>('left');
  const [inkColor, setInkColor] = useState<TextInkColor>('ink');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!heading.trim() && !body.trim()) {
      setError('Enter a heading or text.');
      return;
    }

    const newItem: TextPageItem = {
      id: `txt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'text',
      title: heading.trim() || body.trim().slice(0, 32) || 'Text Page',
      heading: heading.trim(),
      body: body.trim(),
      fontFamily,
      fontSize: 12,
      lineHeight: 1.6,
      alignment,
      inkColor,
    };

    onAddSnippet(newItem);
    setHeading('');
    setBody('');
    setError(null);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="snippet-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
    >
      <div className="ios-glass-elevated w-full max-w-[480px] rounded-[24px] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.1]">
          <h2 id="snippet-modal-title" className="text-[14.5px] font-semibold text-white">
            Text Page
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-zinc-200 hover:bg-white/20 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <input
            id="modal-snippet-heading"
            aria-label="Heading"
            type="text"
            value={heading}
            onChange={(e) => {
              setHeading(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Heading"
            className="ios-glass-recessed w-full rounded-[11px] px-3.5 py-2.5 text-[13.5px] text-white outline-none focus:border-white/40 placeholder:text-zinc-500"
          />

          <textarea
            id="modal-snippet-body"
            aria-label="Body"
            rows={6}
            value={body}
            onChange={(e) => {
              setBody(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Text..."
            className="ios-glass-recessed monochrome-scroll w-full rounded-[11px] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-white outline-none focus:border-white/40 placeholder:text-zinc-500 resize-y"
          />

          <div className="grid grid-cols-2 gap-3">
            <IosSegmentedControl<TextFontFamily>
              ariaLabel="Typeface"
              value={fontFamily}
              onChange={setFontFamily}
              options={[
                { value: 'serif', label: 'Serif' },
                { value: 'sans', label: 'Sans' },
                { value: 'mono', label: 'Mono' },
              ]}
            />

            <IosSegmentedControl<TextAlignment>
              ariaLabel="Alignment"
              value={alignment}
              onChange={setAlignment}
              options={[
                { value: 'left', label: 'Left' },
                { value: 'center', label: 'Center' },
                { value: 'right', label: 'Right' },
              ]}
            />
          </div>

          <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Ink color">
            {INK_OPTIONS.map((opt) => {
              const active = inkColor === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-label={opt.label}
                  title={opt.label}
                  aria-pressed={active}
                  onClick={() => setInkColor(opt.id)}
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

          {error && (
            <p
              role="alert"
              className="text-[12px] text-zinc-200 bg-white/10 border border-white/20 rounded-[10px] px-3 py-2"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="ios-glass-button rounded-[10px] px-4 py-2 text-[12.5px] font-medium text-zinc-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ios-primary-button rounded-[10px] px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
            >
              Add
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
