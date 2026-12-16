import { canvasToBlob, createCanvas, getContext2d } from '@/shared/lib/image';

// "AI로 다시" (누끼가 이미 있을 때): 사용자가 남긴 영역만 AI에게 다시 보여주고 가장자리를 다듬는다.
// 사람이 입고 찍은 사진처럼 몸과 옷이 겹쳐 AI가 헷갈리는 경우, 브러시로 몸을 지운 뒤 다시 돌리면
// 지운 곳은 배경으로 확실히 빠지고 옷 가장자리만 AI가 정리한다.

/** 이 값보다 불투명하면 "사용자가 남긴 영역"으로 본다 */
const KEEP_ALPHA = 16;
/** 옷 주변 여백 (긴 변 기준). AI가 가장자리를 볼 공간 */
const CROP_MARGIN_RATIO = 0.04;
/** AI가 남긴 영역 밖으로 넓힐 수 있는 거리 (긴 변 기준). 지운 곳이 되살아나지 않도록 작게 둔다 */
const GROW_RATIO = 0.008;

type Rect = { left: number; top: number; width: number; height: number };

export type RefineInput = {
  /** AI에 넣을 이미지 (잘라낸 영역, 지운 곳은 단색) */
  blob: Blob;
  rect: Rect;
  /** rect 영역의 색. 남긴 곳은 지금 누끼의 색(채우기 브러시로 바꾼 색 포함), 나머지는 원본 */
  colors: Uint8ClampedArray;
  /** rect 크기의 "AI 결과가 들어갈 수 있는 곳" 마스크 (0/1) */
  allowed: Uint8Array;
};

function keptBounds(alpha: (index: number) => number, width: number, height: number): Rect | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (alpha(y * width + x) > KEEP_ALPHA) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const margin = Math.round(Math.max(width, height) * CROP_MARGIN_RATIO);
  const left = Math.max(0, minX - margin);
  const top = Math.max(0, minY - margin);
  const right = Math.min(width, maxX + 1 + margin);
  const bottom = Math.min(height, maxY + 1 + margin);
  return { left, top, width: right - left, height: bottom - top };
}

/** 이진 마스크를 정사각형 반경 radius만큼 넓힌다 (가로·세로 누적합 두 번, O(n)) */
function dilate(mask: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  const pass = (
    source: Uint8Array,
    length: number,
    lines: number,
    at: (line: number, i: number) => number,
  ) => {
    const out = new Uint8Array(source.length);
    const prefix = new Uint32Array(length + 1);
    for (let line = 0; line < lines; line++) {
      for (let i = 0; i < length; i++)
        prefix[i + 1] = (prefix[i] ?? 0) + (source[at(line, i)] ?? 0);
      for (let i = 0; i < length; i++) {
        const from = Math.max(0, i - radius);
        const to = Math.min(length, i + radius + 1);
        if ((prefix[to] ?? 0) - (prefix[from] ?? 0) > 0) out[at(line, i)] = 1;
      }
    }
    return out;
  };
  const horizontal = pass(mask, width, height, (y, x) => y * width + x);
  return pass(horizontal, height, width, (x, y) => y * width + x);
}

/** 옷의 평균색과 더 먼 쪽(흰색/검정)을 지운 곳 채우는 색으로 쓴다. 흰 옷을 흰 배경과 헷갈리지 않게 */
function pickFill(data: Uint8ClampedArray, alpha: Uint8ClampedArray): number {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < alpha.length; i++) {
    if ((alpha[i] ?? 0) > KEEP_ALPHA) {
      sum +=
        0.299 * (data[i * 4] ?? 0) +
        0.587 * (data[i * 4 + 1] ?? 0) +
        0.114 * (data[i * 4 + 2] ?? 0);
      count++;
    }
  }
  const luminance = count > 0 ? sum / count : 128;
  return luminance > 128 ? 24 : 255;
}

/** 현재 누끼(원본과 같은 크기)에서 AI 입력을 만든다. 남긴 영역이 없으면 null */
export async function buildRefineInput(
  original: HTMLCanvasElement,
  cutout: HTMLCanvasElement,
): Promise<RefineInput | null> {
  const { width, height } = original;
  const cutoutData = getContext2d(cutout, { willReadFrequently: true }).getImageData(
    0,
    0,
    width,
    height,
  ).data;
  const rect = keptBounds((index) => cutoutData[index * 4 + 3] ?? 0, width, height);
  if (!rect) return null;

  const originalData = getContext2d(original, { willReadFrequently: true }).getImageData(
    rect.left,
    rect.top,
    rect.width,
    rect.height,
  );
  const pixels = originalData.data;
  const kept = new Uint8Array(rect.width * rect.height);
  const keptAlpha = new Uint8ClampedArray(rect.width * rect.height);
  for (let y = 0; y < rect.height; y++) {
    for (let x = 0; x < rect.width; x++) {
      const alpha = cutoutData[((rect.top + y) * width + rect.left + x) * 4 + 3] ?? 0;
      const index = y * rect.width + x;
      keptAlpha[index] = alpha;
      if (alpha > KEEP_ALPHA) {
        kept[index] = 1;
        const from = ((rect.top + y) * width + rect.left + x) * 4;
        pixels[index * 4] = cutoutData[from] ?? 0;
        pixels[index * 4 + 1] = cutoutData[from + 1] ?? 0;
        pixels[index * 4 + 2] = cutoutData[from + 2] ?? 0;
      }
    }
  }
  const colors = pixels.slice();

  const fill = pickFill(pixels, keptAlpha);
  for (let i = 0; i < kept.length; i++) {
    if (!kept[i]) {
      pixels[i * 4] = fill;
      pixels[i * 4 + 1] = fill;
      pixels[i * 4 + 2] = fill;
      pixels[i * 4 + 3] = 255;
    }
  }
  const input = createCanvas(rect.width, rect.height);
  getContext2d(input).putImageData(originalData, 0, 0);

  const radius = Math.max(2, Math.round(Math.max(width, height) * GROW_RATIO));
  return {
    blob: await canvasToBlob(input, 'image/png'),
    rect,
    colors,
    allowed: dilate(kept, rect.width, rect.height, radius),
  };
}

/** AI 결과(rect 크기)를 원본 크기 누끼로 되돌린다. 색은 input.colors, 알파는 AI 결과를 허용 영역으로 자른 값 */
export function mergeRefined(
  original: HTMLCanvasElement,
  input: RefineInput,
  aiResult: HTMLCanvasElement,
): HTMLCanvasElement {
  const { rect, allowed } = input;
  const aiAlpha = getContext2d(aiResult, { willReadFrequently: true }).getImageData(
    0,
    0,
    rect.width,
    rect.height,
  ).data;
  const piece = getContext2d(original, { willReadFrequently: true }).getImageData(
    rect.left,
    rect.top,
    rect.width,
    rect.height,
  );
  piece.data.set(input.colors);
  for (let i = 0; i < allowed.length; i++) {
    piece.data[i * 4 + 3] = allowed[i] ? (aiAlpha[i * 4 + 3] ?? 0) : 0;
  }
  const result = createCanvas(original.width, original.height);
  getContext2d(result).putImageData(piece, rect.left, rect.top);
  return result;
}
