import test from 'node:test';
import assert from 'node:assert/strict';
import { detectInstallPlatform } from './pwaInstall';

test('detectInstallPlatform identifies iOS Safari, iPadOS Safari, and iOS third-party browsers', () => {
  const iphoneSafari =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  assert.equal(detectInstallPlatform(iphoneSafari, 5), 'ios-safari');

  const ipadOsSafari =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
  assert.equal(detectInstallPlatform(ipadOsSafari, 5), 'ios-safari');

  const iphoneChrome =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1';
  assert.equal(detectInstallPlatform(iphoneChrome, 5), 'ios-other');
});

test('detectInstallPlatform identifies Android Chrome, Desktop Chrome/Edge, and other desktop browsers', () => {
  const androidChrome =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
  assert.equal(detectInstallPlatform(androidChrome, 5), 'chromium');

  const desktopChrome =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  assert.equal(detectInstallPlatform(desktopChrome, 0), 'chromium');

  const desktopEdge =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0';
  assert.equal(detectInstallPlatform(desktopEdge, 0), 'chromium');

  const desktopFirefox =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';
  assert.equal(detectInstallPlatform(desktopFirefox, 0), 'other');
});
