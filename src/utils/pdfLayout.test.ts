import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_EXPORT_SETTINGS,
  applyAdjustmentsToAllImages,
  computeImagePlacement,
  computePageQualityAudit,
  convertMarginValue,
  duplicatePageItem,
  getEffectiveTextMarginsPts,
  getMarginsPts,
  getPageDimensionsPts,
  movePageByDelta,
  paginateTextSnippet,
  removePageItem,
  reorderPages,
  reversePages,
  rotateAllImagePages,
  sortPagesByName,
  toPoints,
} from './pdfLayout';
import { rotateCropRect } from './imageProcessing';
import type { ImagePageItem, TextPageItem } from '../types/pdf';

test('unit conversions between mm, in, and pt remain exact', () => {
  assert.equal(Math.round(toPoints(25.4, 'mm')), 72);
  assert.equal(toPoints(1, 'in'), 72);
  assert.equal(toPoints(36, 'pt'), 36);
  assert.equal(convertMarginValue(25.4, 'mm', 'in'), 1);
  assert.equal(convertMarginValue(1, 'in', 'pt'), 72);
});

test('default uniform-width setting normalizes mixed resolutions to identical page width', () => {
  assert.equal(DEFAULT_EXPORT_SETTINGS.paperSize, 'uniform-width');
  assert.equal(DEFAULT_EXPORT_SETTINGS.orientation, 'auto');
  assert.equal(DEFAULT_EXPORT_SETTINGS.compression, 'lossless');
  assert.equal(DEFAULT_EXPORT_SETTINGS.margins.top, 0);

  const highRes: ImagePageItem = {
    id: 'img-hi',
    kind: 'image',
    title: 'High Res',
    src: '/hi.png',
    fileName: 'hi.png',
    mimeType: 'image/png',
    naturalWidth: 3000,
    naturalHeight: 4000,
    fileSizeBytes: 500000,
    rotation: 0,
    caption: '',
  };

  const lowRes: ImagePageItem = {
    ...highRes,
    id: 'img-lo',
    title: 'Low Res',
    naturalWidth: 700,
    naturalHeight: 1000,
  };

  const dHi = getPageDimensionsPts(highRes, DEFAULT_EXPORT_SETTINGS);
  const dLo = getPageDimensionsPts(lowRes, DEFAULT_EXPORT_SETTINGS);

  assert.ok(Math.abs(dHi.width - 595.28) < 0.01);
  assert.ok(Math.abs(dLo.width - 595.28) < 0.01);
  assert.ok(Math.abs(dHi.height - 595.28 * (4000 / 3000)) < 0.1);
  assert.ok(Math.abs(dLo.height - 595.28 * (1000 / 700)) < 0.1);
});

test('auto orientation switches A4 between portrait and landscape by image aspect', () => {
  const landscapeImg: ImagePageItem = {
    id: 'land',
    kind: 'image',
    title: 'Landscape',
    src: '/land.png',
    fileName: 'land.png',
    mimeType: 'image/png',
    naturalWidth: 2000,
    naturalHeight: 1000,
    fileSizeBytes: 100000,
    rotation: 0,
    caption: '',
  };
  const portraitImg: ImagePageItem = {
    ...landscapeImg,
    id: 'port',
    naturalWidth: 1000,
    naturalHeight: 2000,
  };

  const settings = { ...DEFAULT_EXPORT_SETTINGS, paperSize: 'a4' as const, orientation: 'auto' as const };
  const landDims = getPageDimensionsPts(landscapeImg, settings);
  const portDims = getPageDimensionsPts(portraitImg, settings);

  assert.ok(landDims.width > landDims.height);
  assert.ok(portDims.height > portDims.width);
});

test('getEffectiveTextMarginsPts adds readable inner padding only when all margins are zero', () => {
  const zeroFallback = getEffectiveTextMarginsPts({ top: 0, right: 0, bottom: 0, left: 0 });
  assert.deepEqual(zeroFallback, { top: 40, right: 40, bottom: 40, left: 40 });

  const explicit = getEffectiveTextMarginsPts({ top: 20, right: 10, bottom: 20, left: 10 });
  assert.deepEqual(explicit, { top: 20, right: 10, bottom: 20, left: 10 });
});

test('image placement preserves aspect ratio and supports crop rects without clipping', () => {
  const marginsPts = getMarginsPts({
    top: 20,
    right: 20,
    bottom: 20,
    left: 20,
    unit: 'mm',
    linked: true,
  });
  const pageW = 595.28;
  const pageH = 841.89;

  const placed = computeImagePlacement(4000, 2000, pageW, pageH, marginsPts, 'contain', 300, 0);
  assert.equal(placed.isClipped, false);
  assert.equal(placed.marginOverflow, false);
  assert.ok(Math.abs(placed.width / placed.height - 2) < 0.01);

  // Cropping 4000x2000 to width=0.5, height=1.0 yields 2000x2000 -> 1:1 square aspect
  const cropped = computeImagePlacement(4000, 2000, pageW, pageH, marginsPts, 'contain', 300, 0, 0, {
    x: 0.25,
    y: 0,
    width: 0.5,
    height: 1,
  });
  assert.ok(Math.abs(cropped.width / cropped.height - 1) < 0.01);
});

test('90-degree rotation swaps natural dimensions and rotates crop rect cleanly', () => {
  const marginsPts = { top: 36, right: 36, bottom: 36, left: 36 };
  const placed = computeImagePlacement(1600, 800, 595.28, 841.89, marginsPts, 'contain', 150, 90);
  assert.ok(Math.abs(placed.width / placed.height - 0.5) < 0.01);
  assert.equal(placed.isClipped, false);

  const rotated90 = rotateCropRect({ x: 0.1, y: 0.2, width: 0.5, height: 0.3 }, 90);
  assert.ok(rotated90);
  assert.ok(Math.abs(rotated90.x - 0.5) < 0.001);
  assert.ok(Math.abs(rotated90.y - 0.1) < 0.001);
  assert.ok(Math.abs(rotated90.width - 0.3) < 0.001);
  assert.ok(Math.abs(rotated90.height - 0.5) < 0.001);
});

test('long text snippets auto-paginate across multiple pages with zero truncation', () => {
  const longParagraph = Array.from(
    { length: 140 },
    (_, i) => `Sentence number ${i + 1} verifies automatic pagination without cutting text.`
  ).join(' ');
  const pages = paginateTextSnippet(
    {
      heading: 'Long Archival Manuscript',
      body: longParagraph,
      fontFamily: 'serif',
      fontSize: 12,
      lineHeight: 1.6,
    },
    460,
    620
  );

  assert.ok(pages.length >= 2, `Expected multiple pages, got ${pages.length}`);
  const rejoined = pages.flatMap((p) => p.bodyLines).join(' ');
  assert.ok(rejoined.includes('Sentence number 1'));
  assert.ok(rejoined.includes('Sentence number 140'));
});

test('page reordering, bulk sort, reverse, rotate all, and adjustments work cleanly', () => {
  const a: TextPageItem = {
    id: 'p1',
    kind: 'text',
    title: 'Page 10',
    heading: 'Page 10',
    body: 'Body 1',
    fontFamily: 'sans',
    fontSize: 12,
    lineHeight: 1.5,
    alignment: 'left',
  };
  const b: TextPageItem = { ...a, id: 'p2', title: 'Page 2' };
  const c: ImagePageItem = {
    id: 'p3',
    kind: 'image',
    title: 'Page 1',
    src: '/p1.png',
    fileName: 'p1.png',
    mimeType: 'image/png',
    naturalWidth: 800,
    naturalHeight: 600,
    fileSizeBytes: 1000,
    rotation: 0,
    caption: '',
  };

  const reordered = reorderPages([a, b, c], 2, 0);
  assert.deepEqual(reordered.map((p) => p.id), ['p3', 'p1', 'p2']);

  const movedDown = movePageByDelta(reordered, 'p3', 1);
  assert.deepEqual(movedDown.map((p) => p.id), ['p1', 'p3', 'p2']);

  const duplicated = duplicatePageItem(movedDown, 'p3', 'p3-copy');
  assert.deepEqual(duplicated.map((p) => p.id), ['p1', 'p3', 'p3-copy', 'p2']);

  const removed = removePageItem(duplicated, 'p3-copy');
  assert.deepEqual(removed.map((p) => p.id), ['p1', 'p3', 'p2']);

  const sorted = sortPagesByName([a, b, c]);
  assert.deepEqual(sorted.map((p) => p.title), ['Page 1', 'Page 2', 'Page 10']);

  const reversed = reversePages(sorted);
  assert.deepEqual(reversed.map((p) => p.title), ['Page 10', 'Page 2', 'Page 1']);

  const rotatedAll = rotateAllImagePages(sorted, 90);
  const rotatedImg = rotatedAll.find((p) => p.id === 'p3') as ImagePageItem;
  assert.equal(rotatedImg.rotation, 90);

  const adjustedAll = applyAdjustmentsToAllImages(rotatedAll, {
    preset: 'scan',
    brightness: 10,
    contrast: 20,
  });
  const adjustedImg = adjustedAll.find((p) => p.id === 'p3') as ImagePageItem;
  assert.equal(adjustedImg.adjustments?.preset, 'scan');
  assert.equal(adjustedImg.adjustments?.brightness, 10);
});

test('fit-content paper mode sizes page cleanly to image plus margins at target DPI', () => {
  const img: ImagePageItem = {
    id: 'i1',
    kind: 'image',
    title: 'Sample',
    src: '/sample.jpg',
    fileName: 'sample.jpg',
    mimeType: 'image/jpeg',
    naturalWidth: 1500,
    naturalHeight: 1500,
    fileSizeBytes: 120000,
    rotation: 0,
    caption: '',
  };
  const settings = {
    ...DEFAULT_EXPORT_SETTINGS,
    paperSize: 'fit-content' as const,
    dpi: 300,
    margins: { top: 36, right: 36, bottom: 36, left: 36, unit: 'pt' as const, linked: true },
  };
  const dims = getPageDimensionsPts(img, settings);
  assert.equal(Math.round(dims.width), 432);
  assert.equal(Math.round(dims.height), 432);

  const audit = computePageQualityAudit(img, settings);
  assert.equal(audit.status, 'pass');
  assert.equal(audit.marginSafe, true);
});
