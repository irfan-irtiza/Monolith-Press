import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

const previewCache = new Map<string, Promise<string | null>>();

/**
 * Renders a real PNG data-URL preview for a single page of an imported PDF.
 * Copies rawBytes via .slice() so the PDF.js worker never detaches the source buffer.
 */
export function renderPdfPagePreview(
  cacheKey: string,
  rawBytes: Uint8Array,
  pageIndex: number,
  maxWidthPx = 900
): Promise<string | null> {
  const fullKey = `${cacheKey}:${pageIndex}:${maxWidthPx}`;
  const cached = previewCache.get(fullKey);
  if (cached) return cached;

  const task = (async (): Promise<string | null> => {
    if (typeof document === 'undefined') return null;

    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

    const loadingTask = pdfjsLib.getDocument({ data: rawBytes.slice() });
    try {
      const doc = await loadingTask.promise;
      const page = await doc.getPage(pageIndex + 1);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(2.5, Math.max(0.25, maxWidthPx / Math.max(1, baseViewport.width)));
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: ctx,
        canvas,
        viewport,
      }).promise;

      page.cleanup();
      return canvas.toDataURL('image/png');
    } catch {
      return null;
    } finally {
      await loadingTask.destroy().catch(() => {});
    }
  })();

  previewCache.set(fullKey, task);
  return task;
}
