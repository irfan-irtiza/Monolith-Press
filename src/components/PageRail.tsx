import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowDownAZ,
  ArrowUp,
  ArrowUpDown,
  Check,
  Copy,
  GripVertical,
  ImagePlus,
  RotateCw,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import type { DocumentPage, ExportSettings } from '../types/pdf';
import { PageSheetCanvas } from './PageSheetCanvas';

interface PageRailProps {
  pages: DocumentPage[];
  selectedPageId: string | null;
  selectedIds: Set<string>;
  settings: ExportSettings;
  onSelectPage: (id: string) => void;
  onToggleSelect: (id: string) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onDeleteSelected: () => void;
  onSortByName: () => void;
  onReversePages: () => void;
  onRotateAll: () => void;
  onUploadFiles: (files: FileList | File[]) => void;
  onOpenTextModal: () => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onMoveDelta: (id: string, delta: number) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export function PageRail({
  pages,
  selectedPageId,
  selectedIds,
  settings,
  onSelectPage,
  onToggleSelect,
  onSelectAll,
  onClearSelection,
  onDeleteSelected,
  onSortByName,
  onReversePages,
  onRotateAll,
  onUploadFiles,
  onOpenTextModal,
  onReorder,
  onMoveDelta,
  onDuplicate,
  onDelete,
  onClearAll,
}: PageRailProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [isFileDragOver, setIsFileDragOver] = useState(false);

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsFileDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files);
    }
  };

  const hasImagePages = pages.some((p) => p.kind === 'image');

  return (
    <aside
      aria-label="Pages"
      className="ios-glass flex w-full flex-1 lg:flex-initial lg:w-[252px] xl:w-[280px] shrink-0 flex-col rounded-[22px] overflow-hidden"
    >
      <div className="p-3.5 border-b border-white/[0.09] space-y-2.5">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-white">Pages</h2>
            {pages.length > 0 && (
              <span className="font-mono-tabular text-[12px] text-zinc-400">{pages.length}</span>
            )}
          </div>
          {pages.length > 0 && (
            <div className="flex items-center gap-0.5">
              {pages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={onSortByName}
                    aria-label="Sort by name"
                    title="Sort A–Z"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-[7px] text-zinc-400 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
                  >
                    <ArrowDownAZ className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onReversePages}
                    aria-label="Reverse order"
                    title="Reverse"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-[7px] text-zinc-400 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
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
                  className="inline-flex h-6 w-6 items-center justify-center rounded-[7px] text-zinc-400 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={onClearAll}
                aria-label="Clear all pages"
                title="Clear all"
                className="inline-flex h-6 w-6 items-center justify-center rounded-[7px] text-zinc-400 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,.pdf,.txt,.md,.markdown,.csv,.json"
          aria-label="Upload images, PDFs, or text files"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onUploadFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Add files or images"
            className="ios-glass-button inline-flex min-h-[40px] lg:min-h-[36px] items-center justify-center gap-1.5 rounded-[11px] px-3 text-[12px] font-medium text-white whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            <ImagePlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Files</span>
          </button>
          <button
            type="button"
            onClick={onOpenTextModal}
            aria-label="Add text snippet"
            className="ios-glass-button inline-flex min-h-[40px] lg:min-h-[36px] items-center justify-center gap-1.5 rounded-[11px] px-3 text-[12px] font-medium text-white whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            <Type className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Text</span>
          </button>
        </div>

        {selectedIds.size > 0 && (
          <div className="flex items-center justify-between gap-1.5 pt-1 text-[11px]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onSelectAll}
                className="ios-glass-button rounded-[7px] px-2 py-1 text-zinc-200 hover:text-white cursor-pointer"
              >
                All
              </button>
              <button
                type="button"
                onClick={onClearSelection}
                className="ios-glass-button rounded-[7px] px-2 py-1 text-zinc-300 hover:text-white cursor-pointer"
              >
                Clear
              </button>
            </div>
            <button
              type="button"
              onClick={onDeleteSelected}
              className="ios-glass-button inline-flex items-center gap-1 rounded-[7px] px-2 py-1 text-zinc-200 hover:text-white cursor-pointer"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              <span>{selectedIds.size}</span>
            </button>
          </div>
        )}
      </div>

      <div
        data-testid="page-filmstrip"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault();
            setIsFileDragOver(true);
          }
        }}
        onDragLeave={() => setIsFileDragOver(false)}
        onDrop={handleFileDrop}
        className={`monochrome-scroll flex-1 overflow-y-auto p-3 space-y-2 transition-colors ${
          isFileDragOver ? 'bg-white/[0.06]' : ''
        }`}
      >
        {pages.length === 0 ? null : (
          pages.map((page, index) => {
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
                    e.dataTransfer.dropEffect = 'move';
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
                className={`group rounded-[14px] p-2.5 transition-all duration-150 ${
                  isSelected
                    ? 'bg-white/[0.14] border border-white/30 shadow-[inset_0_0.5px_0_rgba(255,255,255,0.28)]'
                    : 'bg-white/[0.035] border border-white/[0.07] hover:bg-white/[0.08] hover:border-white/15'
                } ${isDropTarget ? 'ring-2 ring-white ring-offset-1 ring-offset-black' : ''}`}
              >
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

                  <div className="flex flex-col items-center gap-0.5 text-zinc-500 cursor-grab active:cursor-grabbing">
                    <span className="font-mono-tabular text-[10.5px] font-medium text-zinc-400">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectPage(page.id)}
                    aria-label={`Select page ${index + 1}: ${page.title}`}
                    className="flex flex-1 min-w-0 items-center gap-2.5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-white rounded"
                  >
                    <div className="shrink-0 rounded-[4px] overflow-hidden">
                      <PageSheetCanvas
                        page={page}
                        settings={settings}
                        displayWidthPx={42}
                        compact
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-medium text-white truncate">
                        {page.title}
                      </p>
                    </div>
                  </button>
                </div>

                <div className="mt-2 pt-2 border-t border-white/[0.07] flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => onMoveDelta(page.id, -1)}
                      aria-label={`Move ${page.title} up`}
                      title="Move up"
                      className="inline-flex h-8 w-8 lg:h-7 lg:w-7 items-center justify-center rounded-[8px] text-zinc-300 hover:bg-white/15 hover:text-white disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={index === pages.length - 1}
                      onClick={() => onMoveDelta(page.id, 1)}
                      aria-label={`Move ${page.title} down`}
                      title="Move down"
                      className="inline-flex h-8 w-8 lg:h-7 lg:w-7 items-center justify-center rounded-[8px] text-zinc-300 hover:bg-white/15 hover:text-white disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onDuplicate(page.id)}
                      aria-label={`Duplicate ${page.title}`}
                      title="Duplicate"
                      className="inline-flex h-8 w-8 lg:h-7 lg:w-7 items-center justify-center rounded-[8px] text-zinc-300 hover:bg-white/15 hover:text-white cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(page.id)}
                      aria-label={`Remove ${page.title}`}
                      title="Remove"
                      className="inline-flex h-8 w-8 lg:h-7 lg:w-7 items-center justify-center rounded-[8px] text-zinc-400 hover:bg-white/15 hover:text-white cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
