import { encodeOriginal, loadImage, ORIGINAL_MAX_EDGE, resizeToCanvas } from '@/shared/lib/image';

export type PreparedOriginal = { canvas: HTMLCanvasElement; blob: Blob };

/** 고른 사진을 장변 1600px JPEG로 줄인다. 누끼·보정·저장이 모두 이 크기 기준으로 정렬된다 */
export async function prepareOriginal(file: Blob): Promise<PreparedOriginal> {
  const image = await loadImage(file);
  const canvas = resizeToCanvas(image, ORIGINAL_MAX_EDGE);
  const blob = await encodeOriginal(canvas);
  return { canvas, blob };
}
