import { PDFDocument } from 'pdf-lib';
import type { DocumentPage, ImagePageItem, PdfSourcePageItem, TextPageItem } from '../types/pdf';

const TEXT_EXTENSIONS = ['.txt', '.md', '.markdown', '.csv', '.json', '.log'];

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function stripExtension(name: string): string {
  return name.replace(/\.[^/.]+$/, '');
}

function readImageDimensions(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || 1200,
        height: img.naturalHeight || 1600,
      });
    };
    img.onerror = () => reject(new Error('Could not decode image dimensions.'));
    img.src = src;
  });
}

export interface IngestionOutcome {
  pages: DocumentPage[];
  errors: string[];
}

export async function ingestUploadedFiles(fileList: FileList | File[]): Promise<IngestionOutcome> {
  const files = Array.from(fileList);
  const pages: DocumentPage[] = [];
  const errors: string[] = [];

  for (const file of files) {
    const lowerName = file.name.toLowerCase();

    try {
      if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(lowerName)) {
        const buffer = await file.arrayBuffer();
        const rawBytes = new Uint8Array(buffer);
        const objectUrl = URL.createObjectURL(file);
        const { width, height } = await readImageDimensions(objectUrl);

        const imagePage: ImagePageItem = {
          id: createId('img'),
          kind: 'image',
          title: stripExtension(file.name) || 'Untitled Plate',
          src: objectUrl,
          fileName: file.name,
          mimeType: file.type || 'image/png',
          naturalWidth: width,
          naturalHeight: height,
          fileSizeBytes: file.size,
          rotation: 0,
          caption: '',
          rawBytes,
        };
        pages.push(imagePage);
        continue;
      }

      if (file.type === 'application/pdf' || lowerName.endsWith('.pdf')) {
        const buffer = await file.arrayBuffer();
        const rawBytes = new Uint8Array(buffer);
        const loaded = await PDFDocument.load(rawBytes);
        const count = loaded.getPageCount();
        const baseTitle = stripExtension(file.name) || 'Imported PDF';

        for (let idx = 0; idx < count; idx += 1) {
          const srcPage = loaded.getPage(idx);
          const { width, height } = srcPage.getSize();
          const pdfItem: PdfSourcePageItem = {
            id: createId('pdf'),
            kind: 'pdf',
            title: count > 1 ? `${baseTitle} — Page ${idx + 1}` : baseTitle,
            fileName: file.name,
            sourcePageIndex: idx,
            sourcePageCount: count,
            widthPts: width,
            heightPts: height,
            fileSizeBytes: file.size,
            rawBytes,
          };
          pages.push(pdfItem);
        }
        continue;
      }

      if (
        file.type.startsWith('text/') ||
        TEXT_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
      ) {
        const content = await file.text();
        const isCodeLike = lowerName.endsWith('.json') || lowerName.endsWith('.csv') || lowerName.endsWith('.log');
        const textItem: TextPageItem = {
          id: createId('txt'),
          kind: 'text',
          title: stripExtension(file.name) || 'Text Document',
          heading: stripExtension(file.name) || 'Text Document',
          body: content.trim() || '(Empty text file)',
          fontFamily: isCodeLike ? 'mono' : 'serif',
          fontSize: isCodeLike ? 10 : 12,
          lineHeight: 1.55,
          alignment: 'left',
          sourceFileName: file.name,
        };
        pages.push(textItem);
        continue;
      }

      errors.push(`Unsupported file format: ${file.name}. Upload PNG, JPG, WebP, SVG, PDF, TXT, MD, CSV, or JSON.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      errors.push(`Could not process ${file.name}: ${msg}`);
    }
  }

  return { pages, errors };
}
