import React from 'react';
import { Download, Loader2, MonitorDown, Redo2, Undo2, WifiOff } from 'lucide-react';
import type { WorkspaceView } from '../types/pdf';

interface TopBarProps {
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  onExport: () => void;
  isExporting: boolean;
  canExport: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  selectedCount: number;
  canInstall?: boolean;
  onInstall?: () => void;
  isOffline?: boolean;
}

const NAV_ITEMS: { id: WorkspaceView; label: string }[] = [
  { id: 'compose', label: 'Compose' },
  { id: 'grid', label: 'Grid' },
  { id: 'qa', label: 'QA' },
];

export function TopBar({
  activeView,
  onSelectView,
  onExport,
  isExporting,
  canExport,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  selectedCount,
  canInstall = false,
  onInstall,
  isOffline = false,
}: TopBarProps) {
  return (
    <header className="ios-glass-bar sticky top-0 z-30 flex h-[52px] lg:h-[56px] shrink-0 items-center justify-between gap-4 lg:gap-8 px-4 lg:px-6">
      {/* Zone 1: Wordmark */}
      <a
        href="#workspace"
        onClick={(e) => {
          e.preventDefault();
          onSelectView('compose');
        }}
        className="inline-flex items-center gap-2.5 text-[15.5px] lg:text-[16.5px] font-semibold tracking-[-0.025em] text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white rounded"
      >
        <img
          src="/logo.png"
          alt=""
          aria-hidden="true"
          className="h-7 w-7 rounded-[8px] border border-white/15 object-cover shadow-sm"
        />
        <span>Monolith Press</span>
      </a>

      {/* Zone 2: Minimal Single-Word Workspace Links */}
      <nav aria-label="Workspace views" className="hidden lg:flex items-center gap-8">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative py-2 text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-white rounded-sm ${
                isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[9px] h-[2px] bg-white rounded-full"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Offline / Install / Undo-Redo / Primary Action */}
      <div className="flex items-center gap-1.5 shrink-0">
        {isOffline && (
          <span
            role="status"
            aria-label="Offline"
            title="Offline"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] text-zinc-400"
          >
            <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        )}
        {canInstall && onInstall && (
          <button
            type="button"
            onClick={onInstall}
            aria-label="Install app"
            title="Install app"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] text-zinc-200 hover:bg-white/12 hover:text-white cursor-pointer"
          >
            <MonitorDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="Undo"
          title="Undo"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] text-zinc-300 hover:bg-white/12 hover:text-white disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
        >
          <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="Redo"
          title="Redo"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] text-zinc-300 hover:bg-white/12 hover:text-white disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
        >
          <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onExport}
          disabled={!canExport || isExporting}
          aria-label="Export PDF"
          className="ios-primary-button ml-1 inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-1.5 text-[12.5px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {isExporting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>
            {isExporting
              ? 'Exporting'
              : selectedCount > 0
              ? `Export (${selectedCount})`
              : 'Export'}
          </span>
        </button>
      </div>
    </header>
  );
}
