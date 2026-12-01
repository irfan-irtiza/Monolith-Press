import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { DEFAULT_EXPORT_SETTINGS } from './pdfLayout';
import { generatePdfDocument, sanitizeWinAnsi } from './pdfGenerator';
import type { DocumentPage } from '../types/pdf';

// Valid 1x1 lossless opaque black PNG binary
const TINY_PNG_BYTES = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC',
    'base64'
  )
);

test('sanitizeWinAnsi cleanly converts typographic dashes and quotes', () => {
  assert.equal(sanitizeWinAnsi('Plate — “Monolith” …'), 'Plate -- "Monolith" ...');
});

test('generatePdfDocument defaults to uniform-width normalized sheet while fit-content preserves raw dimensions', async () => {
  const pages: DocumentPage[] = [
    {
      id: 'raw-img',
      kind: 'image',
      title: 'Raw Image',
      src: 'memory://raw.png',
      fileName: 'raw.png',
      mimeType: 'image/png',
      naturalWidth: 1500,
      naturalHeight: 1000,
      fileSizeBytes: TINY_PNG_BYTES.byteLength,
      rotation: 0,
      caption: '',
      rawBytes: TINY_PNG_BYTES,
    },
  ];

  // Default uniform-width -> 595.28pt wide x 396.85pt tall
  const uniformOutput = await generatePdfDocument(pages, DEFAULT_EXPORT_SETTINGS);
  assert.equal(uniformOutput.pageCount, 1);
  const reloadedUniform = await PDFDocument.load(uniformOutput.bytes);
  const uSize = reloadedUniform.getPage(0).getSize();
  assert.ok(Math.abs(uSize.width - 595.28) < 0.5);
  assert.ok(Math.abs(uSize.height - 396.85) < 0.5);

  // fit-content at 300 DPI -> 1500/300*72 = 360pt x 1000/300*72 = 240pt
  const fitOutput = await generatePdfDocument(pages, {
    ...DEFAULT_EXPORT_SETTINGS,
    paperSize: 'fit-content',
  });
  const reloadedFit = await PDFDocument.load(fitOutput.bytes);
  const fSize = reloadedFit.getPage(0).getSize();
  assert.ok(Math.abs(fSize.width - 360) < 0.5);
  assert.ok(Math.abs(fSize.height - 240) < 0.5);
});

test('generatePdfDocument creates a valid multi-page PDF with A4 margins, vector text, and scaled PDF pages', async () => {
  const srcPdf = await PDFDocument.create();
  const srcPage = srcPdf.addPage([400, 500]);
  srcPage.drawRectangle({ x: 20, y: 20, width: 100, height: 100 });
  srcPdf.addPage([400, 500]); // blank page without Contents
  const srcPdfBytes = await srcPdf.save();

  const pages: DocumentPage[] = [
    {
      id: 'img-1',
      kind: 'image',
      title: 'Test Plate',
      src: 'memory://tiny.png',
      fileName: 'tiny.png',
      mimeType: 'image/png',
      naturalWidth: 1200,
      naturalHeight: 1600,
      fileSizeBytes: TINY_PNG_BYTES.byteLength,
      rotation: 0,
      caption: 'Caption — Verified',
      rawBytes: TINY_PNG_BYTES,
    },
    {
      id: 'txt-1',
      kind: 'text',
      title: 'Editorial Note',
      heading: 'Monolith Press Architecture',
      body: 'Clean vector typography verified at custom margins and 600 DPI.\n\nSecond paragraph renders cleanly.',
      fontFamily: 'serif',
      fontSize: 12,
      lineHeight: 1.5,
      alignment: 'left',
    },
    {
      id: 'pdf-1',
      kind: 'pdf',
      title: 'Embedded Vector Sheet',
      fileName: 'sheet.pdf',
      sourcePageIndex: 0,
      sourcePageCount: 1,
      widthPts: 400,
      heightPts: 500,
      fileSizeBytes: srcPdfBytes.byteLength,
      rawBytes: srcPdfBytes,
    },
  ];

  // Under A4, even the embedded PDF is placed cleanly onto A4
  const outputA4 = await generatePdfDocument(pages, {
    ...DEFAULT_EXPORT_SETTINGS,
    paperSize: 'a4',
    dpi: 600,
    margins: { top: 20, right: 20, bottom: 20, left: 20, unit: 'mm', linked: true },
  });

  assert.equal(outputA4.pageCount, 3);
  assert.ok(outputA4.bytes.byteLength > 500);

  const reloadedA4 = await PDFDocument.load(outputA4.bytes);
  assert.equal(reloadedA4.getPageCount(), 3);
  const p1 = reloadedA4.getPage(0).getSize();
  const p3 = reloadedA4.getPage(2).getSize();
  assert.ok(Math.abs(p1.width - 595.28) < 1);
  assert.ok(Math.abs(p1.height - 841.89) < 1);
  assert.ok(Math.abs(p3.width - 595.28) < 1);
  assert.ok(Math.abs(p3.height - 841.89) < 1);

  // Under fit-content with 0 margins, PDF page uses direct passthrough dimensions
  const outputPassthrough = await generatePdfDocument([pages[2]], {
    ...DEFAULT_EXPORT_SETTINGS,
    paperSize: 'fit-content',
  });
  const reloadedPass = await PDFDocument.load(outputPassthrough.bytes);
  const passSize = reloadedPass.getPage(0).getSize();
  assert.equal(Math.round(passSize.width), 400);
  assert.equal(Math.round(passSize.height), 500);
});
