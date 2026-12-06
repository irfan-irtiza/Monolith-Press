export interface SmartBackState {
  isInstallModalOpen?: boolean;
  isCropModalOpen: boolean;
  isTextModalOpen: boolean;
  isFiltersOpen: boolean;
  selectedCount: number;
  hasViewHistory: boolean;
  isAtRootView: boolean;
  pageCount: number;
  exitArmed: boolean;
}

export type SmartBackAction =
  | 'close-install'
  | 'close-crop'
  | 'close-text'
  | 'close-filters'
  | 'clear-selection'
  | 'pop-view'
  | 'go-root'
  | 'arm-exit'
  | 'allow-exit';

/**
 * Resolves the highest-priority contextual Back action so hardware/browser Back
 * closes overlays, clears selections, or steps back through views before exiting.
 */
export function resolveSmartBackAction(state: SmartBackState): SmartBackAction {
  if (state.isInstallModalOpen) return 'close-install';
  if (state.isCropModalOpen) return 'close-crop';
  if (state.isTextModalOpen) return 'close-text';
  if (state.isFiltersOpen) return 'close-filters';
  if (state.selectedCount > 0) return 'clear-selection';
  if (state.hasViewHistory) return 'pop-view';
  if (!state.isAtRootView) return 'go-root';
  if (state.pageCount > 0 && !state.exitArmed) return 'arm-exit';
  return 'allow-exit';
}

export function shouldKeepBackSentinel(state: SmartBackState): boolean {
  return resolveSmartBackAction(state) !== 'allow-exit';
}
