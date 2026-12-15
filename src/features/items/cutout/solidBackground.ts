import { createCanvas, getContext2d } from '@/shared/lib/image';

/** 배경색과 이 거리(RGB 유클리드) 이내면 배경으로 본다 */
const COLOR_TOLERANCE = 32;
/** 테두리 픽셀 중 이 비율 이상이 같은 색이어야 단색 배경으로 판정 */
const MIN_BORDER_MATCH = 0.85;
/** 지워진 영역이 너무 작거나 크면 판정 실패로 본다 (옷까지 지웠거나 아무것도 못 지움) */
const MIN_REMOVED_RATIO = 0.05;
const MAX_REMOVED_RATIO = 0.97;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/**
 * 상품컷처럼 배경이 한 가지 색이면 AI 없이 바로 지운다 (M1 "단색 배경 빠른 경로").
 * 테두리에서 시작해 배경색과 비슷한 픽셀만 이어서 지우므로, 옷 안쪽의 같은 색은 남는다.
 * 단색 배경이 아니라고 판단되면 null을 돌려주고, 호출 쪽이 AI 누끼로 넘어간다.
 */
export function removeSolidBackground(source: HTMLCanvasElement): HTMLCanvasElement | null {
  const { width, height } = source;
  const canvas = createCanvas(width, height);
  const ctx = getContext2d(canvas, { willReadFrequently: true });
  ctx.drawImage(source, 0, 0);
  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;

  const borderIndexes: number[] = [];
  for (let x = 0; x < width; x++) {
    borderIndexes.push(x, (height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    borderIndexes.push(y * width, y * width + width - 1);
  }

  const channel = (pixel: number, offset: number) => data[pixel * 4 + offset] ?? 0;
  const background = [0, 1, 2].map((offset) =>
    median(borderIndexes.map((pixel) => channel(pixel, offset))),
  );
  const [bgR = 0, bgG = 0, bgB = 0] = background;
  const distanceToBackground = (pixel: number) =>
    Math.hypot(channel(pixel, 0) - bgR, channel(pixel, 1) - bgG, channel(pixel, 2) - bgB);

  const matched = borderIndexes.filter(
    (pixel) => distanceToBackground(pixel) <= COLOR_TOLERANCE,
  ).length;
  if (matched / borderIndexes.length < MIN_BORDER_MATCH) return null;

  // 테두리에서 시작하는 BFS로 배경과 이어진 픽셀만 지운다
  const total = width * height;
  const removed = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  for (const pixel of borderIndexes) {
    if (!removed[pixel] && distanceToBackground(pixel) <= COLOR_TOLERANCE) {
      removed[pixel] = 1;
      queue[tail++] = pixel;
    }
  }
  while (head < tail) {
    const pixel = queue[head++] ?? 0;
    const x = pixel % width;
    const neighbors = [
      x > 0 ? pixel - 1 : -1,
      x < width - 1 ? pixel + 1 : -1,
      pixel - width,
      pixel + width,
    ];
    for (const next of neighbors) {
      if (next < 0 || next >= total || removed[next]) continue;
      if (distanceToBackground(next) <= COLOR_TOLERANCE) {
        removed[next] = 1;
        queue[tail++] = next;
      }
    }
  }

  const removedRatio = tail / total;
  if (removedRatio < MIN_REMOVED_RATIO || removedRatio > MAX_REMOVED_RATIO) return null;

  for (let pixel = 0; pixel < total; pixel++) {
    if (removed[pixel]) {
      data[pixel * 4 + 3] = 0;
      continue;
    }
    // 지워진 영역과 맞닿은 가장자리는 배경색에 가까울수록 반투명하게 해서 계단 현상을 줄인다
    const x = pixel % width;
    const touchesBackground =
      (x > 0 && removed[pixel - 1]) ||
      (x < width - 1 && removed[pixel + 1]) ||
      (pixel >= width && removed[pixel - width]) ||
      (pixel + width < total && removed[pixel + width]);
    if (touchesBackground) {
      const strength = (distanceToBackground(pixel) - COLOR_TOLERANCE) / COLOR_TOLERANCE;
      data[pixel * 4 + 3] = Math.round(Math.min(1, Math.max(0.35, strength)) * 255);
    }
  }

  ctx.putImageData(image, 0, 0);
  return canvas;
}
