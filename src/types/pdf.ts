export type PageKind = 'image' | 'text' | 'pdf';

export type PaperSizeId = 'uniform-width' | 'a4' | 'letter' | 'legal' | 'a3' | 'fit-content';

export type Orientation = 'auto' | 'portrait' | 'landscape';

export type MarginUnit = 'mm' | 'in' | 'pt';

export type ImageFitMode = 'contain' | 'original-if-fits';

export type CompressionPreset = 'lossless' | 'high' | 'balanced' | 'compact';

export type ImageFilterPreset = 'none' | 'scan' | 'grayscale' | 'magic';

export interface ImageCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageAdjustments {
  preset: ImageFilterPreset;
  brightness: number; // -50 to 50
  contrast: number; // -50 to 50
}

export type TextFontFamily = 'sans' | 'serif' | 'mono';

export type TextAlignment = 'left' | 'center' | 'right';

export type WorkspaceView = 'compose' | 'grid' | 'qa';

export type QaLayoutMode = 'single' | 'spread';

export interface MarginsConfig {
  top: number;
  right: number;
  bottom: number;
  left: number;
  unit: MarginUnit;
  linked: boolean;
}

export interface ExportSettings {
  filename: string;
  dpi: number;
  preserveLosslessBytes: boolean;
  compression: CompressionPreset;
  paperSize: PaperSizeId;
  orientation: Orientation;
  margins: MarginsConfig;
  imageFitMode: ImageFitMode;
  showPageNumbers: boolean;
  paperTone: 'pure-white' | 'archival-ivory';
}

export interface ImagePageItem {
  id: string;
  kind: 'image';
  title: string;
  src: string;
  fileName: string;
  mimeType: string;
  naturalWidth: number;
  naturalHeight: number;
  fileSizeBytes: number;
  rotation: 0 | 90 | 180 | 270;
  caption: string;
  rawBytes?: Uint8Array;
  crop?: ImageCropRect;
  adjustments?: ImageAdjustments;
}

export type TextInkColor = 'ink' | 'cobalt' | 'emerald' | 'terracotta';

export interface TextPageItem {
  id: string;
  kind: 'text';
  title: string;
  heading: string;
  body: string;
  fontFamily: TextFontFamily;
  fontSize: number; // in pt
  lineHeight: number; // multiplier, e.g. 1.55
  alignment: TextAlignment;
  inkColor?: TextInkColor;
  sourceFileName?: string;
}

export interface PdfSourcePageItem {
  id: string;
  kind: 'pdf';
  title: string;
  fileName: string;
  sourcePageIndex: number; // 0-based
  sourcePageCount: number;
  widthPts: number;
  heightPts: number;
  fileSizeBytes: number;
  rawBytes: Uint8Array;
}

export type DocumentPage = ImagePageItem | TextPageItem | PdfSourcePageItem;

export interface MarginsPts {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ImagePlacement {
  x: number;
  y: number; // top-down coordinate from top edge in points
  width: number;
  height: number;
  usableWidth: number;
  usableHeight: number;
  effectiveDpi: number;
  isClipped: boolean;
  meetsTargetDpi: boolean;
  marginOverflow: boolean;
}

export interface PaginatedTextPage {
  pageOffset: number;
  headingLines: string[];
  bodyLines: string[];
}

export interface PageQualityAudit {
  pageId: string;
  status: 'pass' | 'warning';
  effectiveDpi: number | null;
  targetDpi: number;
  pageWidthPts: number;
  pageHeightPts: number;
  outputWidthPx: number;
  outputHeightPx: number;
  derivedPdfPages: number;
  marginSafe: boolean;
  losslessLabel: string;
  summary: string;
  notes: string[];
}

export interface ExportResult {
  blobUrl: string;
  filename: string;
  byteLength: number;
  pageCount: number;
  dpi: number;
  completedAt: number;
}
