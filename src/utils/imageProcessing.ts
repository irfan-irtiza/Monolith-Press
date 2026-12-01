import type { ImageAdjustments, ImageCropRect } from '../types/pdf';

export const DEFAULT_IMAGE_ADJUSTMENTS: ImageAdjustments = {
  preset: 'none',
  brightness: 0,
  contrast: 0,
};

export function hasActiveCrop(crop?: ImageCropRect): boolean {
  return Boolean(
    crop &&
      (crop.x > 0.001 || crop.y > 0.001 || crop.width < 0.999 || crop.height < 0.999)
  );
}

export function isDefaultAdjustments(adj?: ImageAdjustments): boolean {
  return !adj || (adj.preset === 'none' && adj.brightness === 0 && adj.contrast === 0);
}

function clampUnit(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * Rotates a normalized crop rectangle (in post-rotation coordinates) by 90° CW or 270° (90° CCW).
 */
export function rotateCropRect(
  crop: ImageCropRect | undefined,
  deltaDeg: 90 | 270
): ImageCropRect | undefined {
  if (!hasActiveCrop(crop) || !crop) return undefined;
  if (deltaDeg === 90) {
    return {
      x: clampUnit(1 - crop.y - crop.height),
      y: clampUnit(crop.x),
      width: clampUnit(crop.height),
      height: clampUnit(crop.width),
    };
  }
  return {
    x: clampUnit(crop.y),
    y: clampUnit(1 - crop.x - crop.width),
    width: clampUnit(crop.height),
    height: clampUnit(crop.width),
  };
}

/**
 * Builds a CSS filter preview string approximating canvas export adjustments.
 */
export function buildCssFilterString(adj?: ImageAdjustments): string {
  if (isDefaultAdjustments(adj) || !adj) return 'none';

  const parts: string[] = [];
  let brightness = 1 + adj.brightness / 100;
  let contrast = 1 + adj.contrast / 100;

  switch (adj.preset) {
    case 'scan':
      parts.push('grayscale(1)');
      brightness *= 1.12;
      contrast *= 1.75;
      break;
    case 'grayscale':
      parts.push('grayscale(1)');
      break;
    case 'magic':
      parts.push('saturate(1.22)');
      brightness *= 1.1;
      contrast *= 1.3;
      break;
    case 'none':
    default:
      break;
  }

  if (Math.abs(brightness - 1) > 0.005) {
    parts.push(`brightness(${brightness.toFixed(3)})`);
  }
  if (Math.abs(contrast - 1) > 0.005) {
    parts.push(`contrast(${contrast.toFixed(3)})`);
  }

  return parts.length > 0 ? parts.join(' ') : 'none';
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Applies scan/grayscale/enhance presets and brightness/contrast sliders directly to canvas pixels.
 */
export function applyAdjustmentsToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  adj?: ImageAdjustments
): void {
  if (isDefaultAdjustments(adj) || !adj) return;

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const brightOffset = (adj.brightness / 100) * 255;
  const userContrast = 1 + adj.contrast / 100;

  if (adj.preset === 'scan') {
    const contrast = 1.75 * userContrast;
    const scanBright = brightOffset + 18;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      let val = (lum - 128) * contrast + 128 + scanBright;
      if (val > 205) {
        val = 255;
      } else if (val < 110) {
        val = val * 0.85;
      }
      const c = clampByte(val);
      data[i] = c;
      data[i + 1] = c;
      data[i + 2] = c;
    }
  } else if (adj.preset === 'grayscale') {
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const c = clampByte((lum - 128) * userContrast + 128 + brightOffset);
      data[i] = c;
      data[i + 1] = c;
      data[i + 2] = c;
    }
  } else if (adj.preset === 'magic') {
    const contrast = 1.3 * userContrast;
    const magicBright = brightOffset + 14;
    const sat = 1.2;
    for (let i = 0; i < data.length; i += 4) {
      let r = (data[i] - 128) * contrast + 128 + magicBright;
      let g = (data[i + 1] - 128) * contrast + 128 + magicBright;
      let b = (data[i + 2] - 128) * contrast + 128 + magicBright;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = lum + (r - lum) * sat;
      g = lum + (g - lum) * sat;
      b = lum + (b - lum) * sat;
      data[i] = clampByte(r);
      data[i + 1] = clampByte(g);
      data[i + 2] = clampByte(b);
    }
  } else {
    for (let i = 0; i < data.length; i += 4) {
      data[i] = clampByte((data[i] - 128) * userContrast + 128 + brightOffset);
      data[i + 1] = clampByte((data[i + 1] - 128) * userContrast + 128 + brightOffset);
      data[i + 2] = clampByte((data[i + 2] - 128) * userContrast + 128 + brightOffset);
    }
  }

  ctx.putImageData(imgData, 0, 0);
}
