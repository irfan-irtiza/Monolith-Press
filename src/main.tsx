import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initPwaInstallCapture} from './utils/pwaInstall';
import { ErrorBoundary } from './components/ErrorBoundary';

initPwaInstallCapture();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
