import React from 'react';
import { Eye, FileImage, Layers, LayoutGrid, SlidersHorizontal } from 'lucide-react';

export type MobileTabId = 'pages' | 'compose' | 'grid' | 'qa' | 'settings';

interface MobileTabBarProps {
  activeTab: MobileTabId;
  pageCount: number;
  onSelectTab: (tab: MobileTabId) => void;
}

const TABS: {
  id: MobileTabId;
  label: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}[] = [
  { id: 'pages', label: 'Pages', icon: Layers },
  { id: 'compose', label: 'Canvas', icon: FileImage },
  { id: 'grid', label: 'Grid', icon: LayoutGrid },
  { id: 'qa', label: 'QA', icon: Eye },
  { id: 'settings', label: 'Settings', icon: SlidersHorizontal },
];

export function MobileTabBar({ activeTab, pageCount, onSelectTab }: MobileTabBarProps) {
  return (
    <nav
      aria-label="Mobile workspace navigation"
      className="ios-glass-bar lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-white/14 border-b-0"
    >
      <div className="grid grid-cols-5 h-[58px] max-w-xl mx-auto px-1.5">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const label = tab.label;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-[12px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-white ${
                active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 inset-x-2.5 bottom-1.5 rounded-[11px] bg-white/[0.14] border border-white/[0.16] shadow-[inset_0_0.5px_0_rgba(255,255,255,0.28)]"
                />
              )}
              <Icon className="relative z-10 h-[18px] w-[18px]" aria-hidden={true} />
              <span className="relative z-10 text-[10px] font-medium tracking-[-0.01em] whitespace-nowrap">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
