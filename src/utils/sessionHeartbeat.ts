const RTDB_URL = 'https://irfans-web-default-rtdb.firebaseio.com';
const NODE_PATH = 'app_sessions/monolith_press';
const APP_VERSION = '1.0.0';
const STORAGE_KEY = 'mp_session_id_v1';
const THROTTLE_MS = 5 * 60 * 1000;

function getAnonymousSessionId(): string {
  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing && /^[0-9a-f]{32}$/.test(existing)) {
      return existing;
    }
  } catch {
    // Ignore storage access errors
  }

  let generated = '';
  try {
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    generated = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    while (generated.length < 32) {
      generated += Math.floor(Math.random() * 16).toString(16);
    }
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, generated);
  } catch {
    // Ignore storage access errors
  }
  return generated;
}

function getCoarsePlatform(): string {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const raw = (nav.userAgentData?.platform || navigator.userAgent || '').toLowerCase();
  let os = 'Web';
  if (/iphone|ipad|ipod|ios/.test(raw)) os = 'iOS';
  else if (/android/.test(raw)) os = 'Android';
  else if (/win/.test(raw)) os = 'Windows';
  else if (/mac/.test(raw)) os = 'macOS';
  else if (/cros/.test(raw)) os = 'ChromeOS';
  else if (/linux/.test(raw)) os = 'Linux';

  const isPwa =
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);

  return isPwa ? `${os} (PWA)` : os;
}

export function startSessionHeartbeat(): void {
  if (typeof window === 'undefined') return;
  let lastSentAt = 0;

  const sendPing = () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const now = Date.now();
    if (now - lastSentAt < THROTTLE_MS) return;
    lastSentAt = now;

    const sessionId = getAnonymousSessionId();
    const payload = {
      platform: getCoarsePlatform().slice(0, 64),
      appVersion: APP_VERSION.slice(0, 32),
      lastSeenAt: { '.sv': 'timestamp' },
    };

    try {
      fetch(`${RTDB_URL}/${NODE_PATH}/${sessionId}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Fail silently
    }
  };

  sendPing();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      sendPing();
    }
  });
}
