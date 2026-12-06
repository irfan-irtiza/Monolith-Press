import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, MonitorDown, MoreVertical, PlusSquare, Share, X } from 'lucide-react';
import {
  clearDeferredInstallPrompt,
  detectInstallPlatform,
  getDeferredInstallPrompt,
  hasDismissedWelcome,
  isStandaloneMode,
  markWelcomeDismissed,
  subscribePwaInstall,
  type BeforeInstallPromptEvent,
} from '../utils/pwaInstall';

export type InstallModalView = 'none' | 'welcome' | 'ios-guide' | 'browser-guide';

interface PwaInstallPromptProps {
  ready: boolean;
  modalView: InstallModalView;
  onModalViewChange: (next: InstallModalView) => void;
}

export function PwaInstallPrompt({
  ready,
  modalView,
  onModalViewChange,
}: PwaInstallPromptProps) {
  const [isStandalone, setIsStandalone] = useState<boolean>(() => isStandaloneMode());
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    getDeferredInstallPrompt()
  );
  const welcomeShownRef = useRef(false);

  const platform = useMemo(() => {
    if (typeof navigator === 'undefined') return 'other' as const;
    return detectInstallPlatform(navigator.userAgent, navigator.maxTouchPoints ?? 0);
  }, []);

  useEffect(() => {
    const syncPrompt = () => {
      setDeferredPrompt(getDeferredInstallPrompt());
      setIsStandalone(isStandaloneMode());
    };
    const unsubscribe = subscribePwaInstall(syncPrompt);

    const onAppInstalled = () => {
      setIsStandalone(true);
      onModalViewChange('none');
    };
    window.addEventListener('appinstalled', onAppInstalled);

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
    const onDisplayModeChange = () => setIsStandalone(isStandaloneMode());
    mediaQuery?.addEventListener?.('change', onDisplayModeChange);

    return () => {
      unsubscribe();
      window.removeEventListener('appinstalled', onAppInstalled);
      mediaQuery?.removeEventListener?.('change', onDisplayModeChange);
    };
  }, [onModalViewChange]);

  // Show welcome modal once on first visit when not installed
  useEffect(() => {
    if (!ready || welcomeShownRef.current) return;
    welcomeShownRef.current = true;
    if (!isStandalone && !hasDismissedWelcome()) {
      onModalViewChange('welcome');
    }
  }, [ready, isStandalone, onModalViewChange]);

  const dismissModal = useCallback(() => {
    markWelcomeDismissed();
    onModalViewChange('none');
  }, [onModalViewChange]);

  const handleInstallClick = useCallback(async () => {
    markWelcomeDismissed();

    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        clearDeferredInstallPrompt();
        setIsStandalone(true);
      }
      onModalViewChange('none');
      return;
    }

    if (platform === 'ios-safari' || platform === 'ios-other') {
      onModalViewChange('ios-guide');
      return;
    }

    onModalViewChange('browser-guide');
  }, [deferredPrompt, onModalViewChange, platform]);

  if (isStandalone) return null;

  return (
    <>
      {/* Persistent Floating Install App Button */}
      {modalView === 'none' && (
        <button
          type="button"
          onClick={handleInstallClick}
          aria-label="Install App"
          className="ios-glass-dock fixed bottom-[70px] lg:bottom-5 right-4 lg:right-5 z-30 inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-white/15 active:scale-[0.97] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Install App</span>
        </button>
      )}

      {/* First-Visit Welcome Modal */}
      {modalView === 'welcome' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-welcome-title"
          onClick={dismissModal}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ios-glass-elevated relative w-full max-w-[380px] rounded-[24px] p-6 text-center"
          >
            <button
              type="button"
              onClick={dismissModal}
              aria-label="Close"
              className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-zinc-200 hover:bg-white/20 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="mx-auto mb-4 h-16 w-16 overflow-hidden rounded-[18px] border border-white/15 bg-[#131518] shadow-lg">
              <img src="/logo.png" alt="Monolith Press" className="h-full w-full object-cover" />
            </div>

            <h2
              id="pwa-welcome-title"
              className="text-[17px] font-semibold tracking-[-0.02em] text-white"
            >
              Install Monolith Press
            </h2>
            <p className="mt-1.5 text-[12.5px] text-zinc-300">
              Use offline in standalone mode.
            </p>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleInstallClick}
                className="ios-primary-button inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-[13px] font-semibold cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Install App</span>
              </button>
              <button
                type="button"
                onClick={dismissModal}
                className="ios-glass-button min-h-[38px] w-full rounded-[12px] px-4 py-2 text-[12.5px] font-medium text-zinc-300 hover:text-white cursor-pointer"
              >
                Not Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Visual iOS Safari Share -> Add to Home Screen Guide */}
      {modalView === 'ios-guide' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-ios-title"
          onClick={dismissModal}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ios-glass-elevated relative w-full max-w-[390px] rounded-[24px] p-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.09]">
              <h2 id="pwa-ios-title" className="text-[15px] font-semibold text-white">
                Add to Home Screen
              </h2>
              <button
                type="button"
                onClick={dismissModal}
                aria-label="Close"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-zinc-200 hover:bg-white/20 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {platform === 'ios-other' && (
                <p className="rounded-[12px] bg-white/[0.06] border border-white/12 px-3 py-2 text-[12px] text-zinc-200 text-center">
                  Open in Safari first.
                </p>
              )}

              {/* Step 1: Share Button */}
              <div className="ios-glass-recessed flex items-center gap-3 rounded-[14px] p-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-white text-zinc-950 shadow">
                  <Share className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1 text-left">
                  <p className="text-[12.5px] font-medium text-white">
                    1. Tap the Share button in Safari
                  </p>
                </div>
              </div>

              {/* Step 2: Add to Home Screen */}
              <div className="ios-glass-recessed flex items-center gap-3 rounded-[14px] p-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-white/12 border border-white/20 text-white">
                  <PlusSquare className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1 text-left">
                  <p className="text-[12.5px] font-medium text-white">
                    2. Select Add to Home Screen
                  </p>
                </div>
              </div>

              {/* Step 3: Confirm Add */}
              <div className="ios-glass-recessed flex items-center gap-3 rounded-[14px] p-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-white/12 border border-white/20 text-[11px] font-semibold text-white">
                  Add
                </div>
                <div className="min-w-0 flex-1 text-left">
                  <p className="text-[12.5px] font-medium text-white">3. Tap Add to install</p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={dismissModal}
              className="ios-primary-button mt-5 min-h-[40px] w-full rounded-[12px] px-4 py-2 text-[13px] font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Fallback Browser Install Guide (when native prompt is unavailable) */}
      {modalView === 'browser-guide' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-browser-title"
          onClick={dismissModal}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ios-glass-elevated relative w-full max-w-[360px] rounded-[24px] p-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.09]">
              <h2 id="pwa-browser-title" className="text-[15px] font-semibold text-white">
                Install App
              </h2>
              <button
                type="button"
                onClick={dismissModal}
                aria-label="Close"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-zinc-200 hover:bg-white/20 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 ios-glass-recessed flex items-center gap-3 rounded-[14px] p-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-white/12 border border-white/20 text-white">
                {platform === 'chromium' ? (
                  <MonitorDown className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <MoreVertical className="h-4 w-4" aria-hidden="true" />
                )}
              </div>
              <p className="text-[12.5px] font-medium text-white">
                Open browser menu → Install app
              </p>
            </div>

            <button
              type="button"
              onClick={dismissModal}
              className="ios-primary-button mt-5 min-h-[40px] w-full rounded-[12px] px-4 py-2 text-[13px] font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
}
