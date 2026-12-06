import React, { Component, ErrorInfo, ReactNode } from 'react';

declare global {
  interface Window {
    __APP_CRASH_GUARD__?: {
      report: (error: unknown, extra?: { source?: string; componentStack?: string }) => void;
    };
  }
}

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  componentStack: string;
  incidentId: string;
  notes: string;
  copied: boolean;
}

const APP_NAME = "Monolith Press";
const APP_CODE = "MNP";
const SUPPORT_EMAIL = ((import.meta as any)?.env?.VITE_SUPPORT_EMAIL as string) || (typeof window !== 'undefined' && (window as any).__SUPPORT_EMAIL__) || 'support@example.com';
const ACCENT = "#F59E0B";

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    componentStack: '',
    incidentId: '',
    notes: '',
    copied: false,
  };

  public static getDerivedStateFromError(error: Error) {
    const rand = Math.random().toString(16).slice(2, 8).toUpperCase();
    return {
      hasError: true,
      error,
      incidentId: `ERR-${APP_CODE}-${rand}`,
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const compStack = errorInfo?.componentStack || '';
    this.setState({ componentStack: compStack });
    try {
      window.__APP_CRASH_GUARD__?.report(error, {
        source: 'React ErrorBoundary',
        componentStack: compStack,
      });
    } catch {
      // Fallback UI inside render() handles reporting directly
    }
  }

  private buildBody(compact: boolean) {
    const err = this.state.error;
    const url = typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '/';
    const lines = [
      `App: ${APP_NAME}`,
      `Incident ID: ${this.state.incidentId}`,
      'Source: React ErrorBoundary',
      `Error: ${err?.name || 'RenderError'}: ${err?.message || 'Unexpected render failure'}`,
      `Page: ${url}`,
      `Time: ${new Date().toISOString()}`,
      this.state.notes.trim() ? `\nUser Notes: ${this.state.notes.trim()}` : '',
      this.state.componentStack
        ? `\nComponent Stack:\n${compact ? this.state.componentStack.slice(0, 350) : this.state.componentStack}`
        : '',
      err?.stack ? `\nStack Trace:\n${compact ? err.stack.slice(0, 650) : err.stack}` : '',
    ].filter(Boolean);
    return lines.join('\n');
  }

  public render() {
    if (this.state.hasError) {
      const subject = `[Crash Report] ${APP_NAME} (${this.state.incidentId})`;
      const compactBody = this.buildBody(true).slice(0, 1750);
      const mailtoHref = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(compactBody)}`;
      const gmailHref = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(SUPPORT_EMAIL)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(compactBody)}`;

      return (
        <div
          style={{
            minHeight: '100vh',
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            background: 'linear-gradient(180deg, #070A10 0%, #05070B 100%)',
            color: '#F1F5F9',
            fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '580px',
              borderRadius: '22px',
              overflow: 'hidden',
              background: 'linear-gradient(180deg, #111622 0%, #0B0F18 100%)',
              border: '1px solid rgba(255,255,255,0.1)',
              boxShadow: '0 30px 80px -20px rgba(0,0,0,0.75)',
            }}
          >
            <div
              style={{
                padding: '18px 22px',
                background: 'rgba(255,255,255,0.03)',
                borderBottom: '1px solid rgba(128,128,128,0.2)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <div>
                <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: ACCENT }}>
                  {APP_NAME} • Recovery Mode
                </div>
                <div style={{ fontSize: '18px', fontWeight: 700, color: '#FFFFFF', marginTop: '2px' }}>
                  Something went wrong
                </div>
              </div>
              <span style={{ fontFamily: 'monospace', fontSize: '11px', padding: '4px 10px', borderRadius: '999px', background: 'rgba(128,128,128,0.14)', color: '#E2E8F0' }}>
                {this.state.incidentId}
              </span>
            </div>

            <div style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.55, color: '#94A3B8' }}>
                This screen hit an unexpected rendering error. You can report the diagnostics directly to <strong>{SUPPORT_EMAIL}</strong> or recover the app safely.
              </p>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '12px',
                  fontFamily: 'monospace',
                  fontSize: '12px',
                  color: '#EF4444',
                  background: '#06080D',
                  border: '1px solid rgba(128,128,128,0.2)',
                  wordBreak: 'break-word',
                }}
              >
                {this.state.error?.message || 'Unexpected rendering error'}
              </div>

              <textarea
                value={this.state.notes}
                onChange={(e) => this.setState({ notes: e.target.value })}
                placeholder="Optional: What were you doing right before this error?"
                style={{
                  width: '100%',
                  minHeight: '64px',
                  borderRadius: '12px',
                  padding: '10px 12px',
                  fontSize: '12.5px',
                  background: '#06080D',
                  color: '#F8FAFC',
                  border: '1px solid rgba(128,128,128,0.22)',
                }}
              />

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <a
                  href={mailtoHref}
                  style={{
                    background: ACCENT,
                    color: '#06080D',
                    padding: '9px 14px',
                    borderRadius: '10px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    textDecoration: 'none',
                  }}
                >
                  ✉ Report via Email
                </a>
                <a
                  href={gmailHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    padding: '9px 14px',
                    borderRadius: '10px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    textDecoration: 'none',
                    border: '1px solid rgba(128,128,128,0.28)',
                    color: '#E2E8F0',
                  }}
                >
                  Open in Gmail
                </a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(this.buildBody(false)).catch(() => {});
                    this.setState({ copied: true });
                    setTimeout(() => this.setState({ copied: false }), 1600);
                  }}
                  style={{
                    padding: '9px 14px',
                    borderRadius: '10px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: 'transparent',
                    border: '1px solid rgba(128,128,128,0.28)',
                    color: '#E2E8F0',
                  }}
                >
                  {this.state.copied ? 'Copied ✓' : 'Copy Full Report'}
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', paddingTop: '6px', borderTop: '1px solid rgba(128,128,128,0.18)' }}>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '10px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: 'transparent',
                    border: '1px solid rgba(128,128,128,0.28)',
                    color: '#E2E8F0',
                  }}
                >
                  ↻ Reload App
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      sessionStorage.clear();
                    } catch {}
                    window.location.assign('/');
                  }}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '10px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: 'transparent',
                    border: '1px solid rgba(128,128,128,0.28)',
                    color: '#E2E8F0',
                  }}
                >
                  Reset Session &amp; Go Home
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
