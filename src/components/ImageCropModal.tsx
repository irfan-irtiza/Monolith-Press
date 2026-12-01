import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { ImageCropRect, ImagePageItem } from '../types/pdf';
import { buildCssFilterString, hasActiveCrop } from '../utils/imageProcessing';

interface ImageCropModalProps {
  open: boolean;
  page: ImagePageItem | null;
  onClose: () => void;
  onApply: (crop: ImageCropRect | undefined) => void;
}

type DragMode =
  | 'move'
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w';

const FULL_RECT: ImageCropRect = { x: 0, y: 0, width: 1, height: 1 };
const MIN_SIZE = 0.08;

export function ImageCropModal({ open, page, onClose, onApply }: ImageCropModalProps) {
  const [rect, setRect] = useState<ImageCropRect>(FULL_RECT);
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    startRect: ImageCropRect;
  } | null>(null);

  useEffect(() => {
    if (open && page) {
      setRect(page.crop ?? FULL_RECT);
    }
  }, [open, page]);

  if (!open || !page) return null;

  const isSideways = page.rotation === 90 || page.rotation === 270;
  const effW = Math.max(1, isSideways ? page.naturalHeight : page.naturalWidth);
  const effH = Math.max(1, isSideways ? page.naturalWidth : page.naturalHeight);
  const aspect = effW / effH;

  const maxBoxW = 460;
  const maxBoxH = 380;
  const boxW = aspect >= maxBoxW / maxBoxH ? maxBoxW : Math.round(maxBoxH * aspect);
  const boxH = aspect >= maxBoxW / maxBoxH ? Math.round(maxBoxW / aspect) : maxBoxH;

  const startDrag = (mode: DragMode) => (e: React.PointerEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startRect: rect,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    const frame = frameRef.current;
    if (!drag || !frame) return;

    const bounds = frame.getBoundingClientRect();
    const dx = (e.clientX - drag.startX) / Math.max(1, bounds.width);
    const dy = (e.clientY - drag.startY) / Math.max(1, bounds.height);
    const s = drag.startRect;

    if (drag.mode === 'move') {
      const nextX = Math.max(0, Math.min(1 - s.width, s.x + dx));
      const nextY = Math.max(0, Math.min(1 - s.height, s.y + dy));
      setRect({ ...s, x: nextX, y: nextY });
      return;
    }

    let left = s.x;
    let top = s.y;
    let right = s.x + s.width;
    let bottom = s.y + s.height;

    if (drag.mode.includes('w')) {
      left = Math.max(0, Math.min(right - MIN_SIZE, s.x + dx));
    }
    if (drag.mode.includes('e')) {
      right = Math.min(1, Math.max(left + MIN_SIZE, s.x + s.width + dx));
    }
    if (drag.mode.includes('n')) {
      top = Math.max(0, Math.min(bottom - MIN_SIZE, s.y + dy));
    }
    if (drag.mode.includes('s')) {
      bottom = Math.min(1, Math.max(top + MIN_SIZE, s.y + s.height + dy));
    }

    setRect({
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    });
  };

  const stopDrag = () => {
    dragRef.current = null;
  };

  const handleConfirm = () => {
    onApply(hasActiveCrop(rect) ? rect : undefined);
    onClose();
  };

  const filterCss = buildCssFilterString(page.adjustments);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="crop-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
    >
      <div className="ios-glass-elevated w-full max-w-[540px] rounded-[24px] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.1]">
          <h2 id="crop-modal-title" className="text-[14px] font-semibold text-white">
            Crop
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

        <div className="flex items-center justify-center p-5 bg-black/35">
          <div
            ref={frameRef}
            style={{ width: `${boxW}px`, height: `${boxH}px` }}
            className="relative overflow-hidden select-none touch-none rounded-[6px] bg-zinc-950"
            onPointerMove={handlePointerMove}
            onPointerUp={stopDrag}
            onPointerCancel={stopDrag}
          >
            <img
              src={page.src}
              alt={page.title}
              draggable={false}
              style={{
                filter: filterCss === 'none' ? undefined : filterCss,
                transform: page.rotation
                  ? `translate(-50%, -50%) rotate(${page.rotation}deg)`
                  : 'translate(-50%, -50%)',
                width: isSideways ? `${boxH}px` : `${boxW}px`,
                height: isSideways ? `${boxW}px` : `${boxH}px`,
                maxWidth: 'none',
              }}
              className="absolute left-1/2 top-1/2 object-contain pointer-events-none select-none"
            />

            {/* Darkened outer crop mask */}
            <div
              style={{
                left: 0,
                top: 0,
                right: 0,
                height: `${rect.y * 100}%`,
              }}
              className="absolute bg-black/60 pointer-events-none"
            />
            <div
              style={{
                left: 0,
                top: `${(rect.y + rect.height) * 100}%`,
                right: 0,
                bottom: 0,
              }}
              className="absolute bg-black/60 pointer-events-none"
            />
            <div
              style={{
                left: 0,
                top: `${rect.y * 100}%`,
                width: `${rect.x * 100}%`,
                height: `${rect.height * 100}%`,
              }}
              className="absolute bg-black/60 pointer-events-none"
            />
            <div
              style={{
                left: `${(rect.x + rect.width) * 100}%`,
                top: `${rect.y * 100}%`,
                right: 0,
                height: `${rect.height * 100}%`,
              }}
              className="absolute bg-black/60 pointer-events-none"
            />

            {/* Active Crop Selection Box */}
            <div
              onPointerDown={startDrag('move')}
              style={{
                left: `${rect.x * 100}%`,
                top: `${rect.y * 100}%`,
                width: `${rect.width * 100}%`,
                height: `${rect.height * 100}%`,
              }}
              className="absolute border-[1.5px] border-white cursor-move"
            >
              {/* Rule-of-thirds grid */}
              <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                <div className="border-r border-b border-white/25" />
                <div className="border-r border-b border-white/25" />
                <div className="border-b border-white/25" />
                <div className="border-r border-b border-white/25" />
                <div className="border-r border-b border-white/25" />
                <div className="border-b border-white/25" />
                <div className="border-r border-white/25" />
                <div className="border-r border-white/25" />
                <div />
              </div>

              {/* Corner handles */}
              <span
                onPointerDown={startDrag('nw')}
                aria-label="Resize top left"
                className="absolute -left-2 -top-2 h-4 w-4 rounded-full bg-white border border-black/40 shadow cursor-nwse-resize"
              />
              <span
                onPointerDown={startDrag('ne')}
                aria-label="Resize top right"
                className="absolute -right-2 -top-2 h-4 w-4 rounded-full bg-white border border-black/40 shadow cursor-nesw-resize"
              />
              <span
                onPointerDown={startDrag('sw')}
                aria-label="Resize bottom left"
                className="absolute -left-2 -bottom-2 h-4 w-4 rounded-full bg-white border border-black/40 shadow cursor-nesw-resize"
              />
              <span
                onPointerDown={startDrag('se')}
                aria-label="Resize bottom right"
                className="absolute -right-2 -bottom-2 h-4 w-4 rounded-full bg-white border border-black/40 shadow cursor-nwse-resize"
              />

              {/* Edge handles */}
              <span
                onPointerDown={startDrag('n')}
                aria-label="Resize top"
                className="absolute left-1/2 -top-1.5 -translate-x-1/2 h-3 w-7 rounded-full bg-white/90 border border-black/30 cursor-ns-resize"
              />
              <span
                onPointerDown={startDrag('s')}
                aria-label="Resize bottom"
                className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 h-3 w-7 rounded-full bg-white/90 border border-black/30 cursor-ns-resize"
              />
              <span
                onPointerDown={startDrag('w')}
                aria-label="Resize left"
                className="absolute -left-1.5 top-1/2 -translate-y-1/2 h-7 w-3 rounded-full bg-white/90 border border-black/30 cursor-ew-resize"
              />
              <span
                onPointerDown={startDrag('e')}
                aria-label="Resize right"
                className="absolute -right-1.5 top-1/2 -translate-y-1/2 h-7 w-3 rounded-full bg-white/90 border border-black/30 cursor-ew-resize"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={() => setRect(FULL_RECT)}
            className="ios-glass-button rounded-[10px] px-3.5 py-2 text-[12px] font-medium text-zinc-200 cursor-pointer"
          >
            Reset
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="ios-glass-button rounded-[10px] px-4 py-2 text-[12px] font-medium text-zinc-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="ios-primary-button rounded-[10px] px-4 py-2 text-[12px] font-semibold cursor-pointer"
            >
              Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
