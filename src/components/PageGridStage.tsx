import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownAZ,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Check,
  Copy,
  GripHorizontal,
  ImagePlus,
  RotateCw,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type { DocumentPage, ExportSettings } from '../types/pdf';
import { PageSheetCanvas } from './PageSheetCanvas';

interface PageGridStageProps {
  pages: DocumentPage[];
  selectedPageId: string | null;
  selectedIds: Set<string>;
  settings: ExportSettings;
  onSelectAndCompose: (id: string) => void;
  onToggleSelect: (id: string) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onDeleteSelected: () => void;
  onSortByName: () => void;
  onReversePages: () => void;
  onRotateAll: () => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onMoveDelta: (id: string, delta: number) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onTriggerUpload: () => void;
  onOpenTextModal: () => void;
}

export function PageGridStage({
  pages,
  selectedPageId,
  selectedIds,
  settings,
  onSelectAndCompose,
  onToggleSelect,
  onSelectAll,
  onClearSelection,
  onDeleteSelected,
  onSortByName,
  onReversePages,
  onRotateAll,
  onReorder,
  onMoveDelta,
  onDuplicate,
  onDelete,
  onTriggerUpload,
  onOpenTextModal,
}: PageGridStageProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [gridWidth, setGridWidth] = useState<number>(800);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = gridRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (w && w > 0) setGridWidth(w);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [pages.length]);

  const cardThumbWidth = gridWidth < 540 ? Math.max(108, Math.floor((gridWidth - 76) / 2)) : 168;
  const hasImagePages = pages.some((p) => p.kind === 'image');

  return (
    <section
      aria-label="Page grid"
      className="ios-glass studio-stage-surface flex flex-1 min-w-0 flex-col rounded-[22px] overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-2">
          <h1 className="text-[14px] font-semibold text-white">Grid</h1>
          {pages.length > 0 && (
            <span className="font-mono-tabular text-[12px] text-zinc-400">{pages.length}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {pages.length > 1 && (
            <>
              <button
                type="button"
                onClick={onSortByName}
                aria-label="Sort by name"
                title="Sort A–Z"
                className="ios-glass-button inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] text-zinc-200 hover:text-white cursor-pointer"
              >
                <ArrowDownAZ className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onReversePages}
                aria-label="Reverse order"
                title="Reverse"
                className="ios-glass-button inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] text-zinc-200 hover:text-white cursor-pointer"
              >
                <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          )}
          {hasImagePages && (
            <button
              type="button"
              onClick={onRotateAll}
              aria-label="Rotate all images"
              title="Rotate all +90°"
              className="ios-glass-button inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] text-zinc-200 hover:text-white cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onTriggerUpload}
            aria-label="Add files"
            className="ios-glass-button inline-flex min-h-[34px] items-center gap-1.5 rounded-[10px] px-3 text-[12px] font-medium text-white whitespace-nowrap cursor-pointer"
          >
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Files</span>
          </button>
          <button
            type="button"
            onClick={onOpenTextModal}
            aria-label="Add text"
            className="ios-glass-button inline-flex min-h-[34px] items-center gap-1.5 rounded-[10px] px-3 text-[12px] font-medium text-white whitespace-nowrap cursor-pointer"
          >
            <Type className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Text</span>
          </button>
        </div>
      </div>

      {selectedIds.size > 0 && (
        <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-white/[0.08] bg-white/[0.03] text-[12px]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSelectAll}
              className="ios-glass-button rounded-[8px] px-2.5 py-1 text-zinc-200 hover:text-white cursor-pointer"
            >
              All
            </button>
            <button
              type="button"
              onClick={onClearSelection}
              className="ios-glass-button rounded-[8px] px-2.5 py-1 text-zinc-300 hover:text-white cursor-pointer"
            >
              Clear
            </button>
          </div>
          <button
            type="button"
            onClick={onDeleteSelected}
            className="ios-glass-button inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-zinc-200 hover:text-white cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Delete ({selectedIds.size})</span>
          </button>
        </div>
      )}

      <div ref={gridRef} className="monochrome-scroll flex-1 overflow-y-auto p-4 sm:p-5">
        {pages.length === 0 ? (
          <div className="flex h-full min-h-[320px] flex-col items-center justify-center text-center">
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
          <div
            data-testid="page-grid-list"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3.5 sm:gap-5"
          >
            {pages.map((page, index) => {
              const isSelected = page.id === selectedPageId;
              const isChecked = selectedIds.has(page.id);
              const isDropTarget =
                dragOverIndex === index && dragIndex !== null && dragIndex !== index;

              return (
                <div
                  key={page.id}
                  draggable
                  onDragStart={(e) => {
                    setDragIndex(index);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(index));
                  }}
                  onDragOver={(e) => {
                    if (dragIndex !== null) {
                      e.preventDefault();
                      setDragOverIndex(index);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverIndex === index) setDragOverIndex(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIndex !== null && dragIndex !== index) {
                      onReorder(dragIndex, index);
                    }
                    setDragIndex(null);
                    setDragOverIndex(null);
                  }}
                  onDragEnd={() => {
                    setDragIndex(null);
                    setDragOverIndex(null);
                  }}
                  className={`flex flex-col rounded-[16px] p-2.5 sm:p-3 transition-all duration-150 ${
                    isSelected
                      ? 'bg-white/[0.13] border border-white/32'
                      : 'bg-white/[0.04] border border-white/[0.08] hover:border-white/22'
                  } ${isDropTarget ? 'ring-2 ring-white scale-[1.01]' : ''}`}
                >
                  <div className="flex items-center justify-between pb-2 text-zinc-400">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleSelect(page.id)}
                        aria-pressed={isChecked}
                        aria-label={`Select ${page.title}`}
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border transition-colors cursor-pointer ${
                          isChecked
                            ? 'bg-white border-white text-zinc-950'
                            : 'border-white/25 bg-black/20 text-transparent hover:border-white/50'
                        }`}
                      >
                        <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
                      </button>
                      <span className="font-mono-tabular text-[11.5px] font-semibold text-white">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <GripHorizontal
                      className="h-4 w-4 cursor-grab active:cursor-grabbing text-zinc-500"
                      aria-hidden="true"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectAndCompose(page.id)}
                    aria-label={`Open page ${index + 1} (${page.title})`}
                    className="flex flex-1 items-center justify-center py-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-white rounded-lg"
                  >
                    <PageSheetCanvas
                      page={page}
                      settings={settings}
                      displayWidthPx={cardThumbWidth}
                      pageNumber={index + 1}
                    />
                  </button>

                  <div className="pt-2.5 mt-2 border-t border-white/[0.07]">
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => onMoveDelta(page.id, -1)}
                          aria-label={`Move ${page.title} earlier`}
                          title="Move left"
                          className="ios-glass-button inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-zinc-200 disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={index === pages.length - 1}
                          onClick={() => onMoveDelta(page.id, 1)}
                          aria-label={`Move ${page.title} later`}
                          title="Move right"
                          className="ios-glass-button inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-zinc-200 disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onDuplicate(page.id)}
                          aria-label={`Duplicate ${page.title}`}
                          title="Duplicate"
                          className="ios-glass-button inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-zinc-200 cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(page.id)}
                          aria-label={`Delete ${page.title}`}
                          title="Delete"
                          className="ios-glass-button inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-zinc-400 hover:text-white cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
