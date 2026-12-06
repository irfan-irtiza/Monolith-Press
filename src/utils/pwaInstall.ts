export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallPlatform = 'ios-safari' | 'ios-other' | 'chromium' | 'other';

export const WELCOME_DISMISSED_KEY = 'monolith-press:pwa-welcome-dismissed';

/**
 * Detects whether the user is on iOS Safari, a non-Safari iOS browser, Chromium (Chrome/Android/Edge), or another browser.
 */
export function detectInstallPlatform(userAgent: string, maxTouchPoints = 0): InstallPlatform {
  const isIos =
    /iPad|iPhone|iPod/i.test(userAgent) ||
    (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);

  if (isIos) {
    const isSafari =
      /Safari/i.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(userAgent);
    return isSafari ? 'ios-safari' : 'ios-other';
  }

  if (/Android|Chrome|Chromium|Edg|OPR|Brave|SamsungBrowser/i.test(userAgent)) {
    return 'chromium';
  }

  return 'other';
}

/**
 * Returns true when running inside an installed standalone PWA window.
 */
export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;

  const displayStandalone = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  const displayOverlay =
    window.matchMedia?.('(display-mode: window-controls-overlay)').matches ?? false;
  const iosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  const androidReferrer =
    typeof document !== 'undefined' && document.referrer.startsWith('android-app://');

  return displayStandalone || displayOverlay || iosStandalone || androidReferrer;
}

export function hasDismissedWelcome(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(WELCOME_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markWelcomeDismissed(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(WELCOME_DISMISSED_KEY, '1');
  } catch {
    // Ignore storage restrictions in private browsing
  }
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let initialized = false;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

/**
 * Captures beforeinstallprompt and appinstalled early at startup so events fired before React mounts are never lost.
 */
export function initPwaInstallCapture(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    markWelcomeDismissed();
    notifyListeners();
  });
}

export function getDeferredInstallPrompt(): BeforeInstallPromptEvent | null {
  return deferredPrompt;
}

export function clearDeferredInstallPrompt(): void {
  deferredPrompt = null;
  notifyListeners();
}

export function subscribePwaInstall(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
