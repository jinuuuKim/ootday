// 이미지 디코딩·리사이즈·인코딩. 전부 메인 스레드 canvas로 처리한다 (1600px 이하라 충분히 빠르다).

/** 원본은 장변 1600px로 줄여 저장한다 (M1 완료 기준) */
export const ORIGINAL_MAX_EDGE = 1600;
/** 목록용 썸네일 장변 */
export const THUMBNAIL_MAX_EDGE = 300;

const JPEG_QUALITY = 0.85;
const THUMBNAIL_JPEG_QUALITY = 0.8;

/** EXIF 회전을 반영해 디코딩한다. img 요소는 모든 최신 브라우저에서 EXIF 방향을 자동 적용한다 */
export async function loadImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch {
    throw new Error('이미지를 열 수 없습니다. JPG·PNG 사진인지 확인하세요.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

export function getContext2d(
  canvas: HTMLCanvasElement,
  options?: CanvasRenderingContext2DSettings,
): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', options);
  if (!ctx) {
    throw new Error('이미지 처리를 시작할 수 없습니다. 브라우저를 새로고침한 뒤 다시 시도하세요.');
  }
  return ctx;
}

export function fitSize(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

type SizedSource = HTMLImageElement | HTMLCanvasElement;

function sourceSize(source: SizedSource): { width: number; height: number } {
  return source instanceof HTMLImageElement
    ? { width: source.naturalWidth, height: source.naturalHeight }
    : { width: source.width, height: source.height };
}

/** 장변을 maxEdge 이하로 줄인 canvas. 이미 작으면 원래 크기 그대로 복사한다 */
export function resizeToCanvas(source: SizedSource, maxEdge: number): HTMLCanvasElement {
  const { width, height } = fitSize(sourceSize(source).width, sourceSize(source).height, maxEdge);
  const canvas = createCanvas(width, height);
  const ctx = getContext2d(canvas);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return canvas;
}

export async function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: 'image/jpeg' | 'image/png',
  quality?: number,
): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, type, quality);
  });
  if (!blob) {
    throw new Error('이미지를 저장 형식으로 바꾸지 못했습니다. 다시 시도하세요.');
  }
  return blob;
}

export async function encodeOriginal(canvas: HTMLCanvasElement): Promise<Blob> {
  return canvasToBlob(canvas, 'image/jpeg', JPEG_QUALITY);
}

export async function encodeCutout(canvas: HTMLCanvasElement): Promise<Blob> {
  return canvasToBlob(canvas, 'image/png');
}

/** 불투명 픽셀이 있는 영역만 잘라낸다. 전부 투명하면 null */
export function trimTransparent(canvas: HTMLCanvasElement, padding = 4): HTMLCanvasElement | null {
  const { width, height } = canvas;
  const data = getContext2d(canvas, { willReadFrequently: true }).getImageData(
    0,
    0,
    width,
    height,
  ).data;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((data[(y * width + x) * 4 + 3] ?? 0) > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;

  const left = Math.max(0, minX - padding);
  const top = Math.max(0, minY - padding);
  const right = Math.min(width, maxX + 1 + padding);
  const bottom = Math.min(height, maxY + 1 + padding);
  const trimmed = createCanvas(right - left, bottom - top);
  getContext2d(trimmed).drawImage(
    canvas,
    left,
    top,
    right - left,
    bottom - top,
    0,
    0,
    right - left,
    bottom - top,
  );
  return trimmed;
}

/**
 * 목록용 썸네일. 누끼가 있으면 여백을 잘라낸 투명 PNG, 없으면 원본 JPEG.
 */
export async function makeThumbnail(
  original: HTMLCanvasElement,
  cutout: HTMLCanvasElement | null,
): Promise<Blob> {
  const trimmed = cutout ? trimTransparent(cutout) : null;
  if (trimmed) {
    return canvasToBlob(resizeToCanvas(trimmed, THUMBNAIL_MAX_EDGE), 'image/png');
  }
  return canvasToBlob(
    resizeToCanvas(original, THUMBNAIL_MAX_EDGE),
    'image/jpeg',
    THUMBNAIL_JPEG_QUALITY,
  );
}

/** Blob → canvas. 크기를 지정하면 그 크기로 늘리거나 줄여 그린다 (누끼를 원본에 정렬할 때) */
export async function blobToCanvas(
  blob: Blob,
  size?: { width: number; height: number },
): Promise<HTMLCanvasElement> {
  const img = await loadImage(blob);
  const width = size?.width ?? img.naturalWidth;
  const height = size?.height ?? img.naturalHeight;
  const canvas = createCanvas(width, height);
  getContext2d(canvas).drawImage(img, 0, 0, width, height);
  return canvas;
}
