import { CanvasTexture, SRGBColorSpace } from 'three';
import { blobStore } from '@/data/blobs';
import { blobToCanvas, createCanvas, getContext2d, trimTransparent } from '@/shared/lib/image';
import type { Item } from '@/shared/types/item';

/** iOS GPU 메모리 상한 (MANNEQUIN.md §9) */
const MAX_TEXTURE_EDGE = 1024;
/** 판 가장자리 바깥이 투명하게 늘어나도록 둘레에 두는 투명 여백 */
const EDGE_PADDING = 2;

export type GarmentTexture = { texture: CanvasTexture; aspect: number };

/**
 * 옷 누끼를 마네킹용 텍스처로. 여백을 잘라 옷만 남기고 1024px 이하로 줄인다.
 * 누끼가 없는 옷(원본 사진만 있는 옷)은 배경까지 붙어 보이므로 올리지 않는다 → null
 */
export async function loadGarmentTexture(item: Item): Promise<GarmentTexture | null> {
  const trimmed = await loadGarmentCutout(item);
  if (!trimmed) return null;
  return planeTexture(trimmed);
}

/** 여백을 잘라낸 누끼 캔버스. 누끼가 없으면 null */
export async function loadGarmentCutout(item: Item): Promise<HTMLCanvasElement | null> {
  if (!item.imageCutout) return null;
  const blob = await blobStore.get(item.imageCutout);
  if (!blob) return null;
  return trimTransparent(await blobToCanvas(blob));
}

/** 3A 판에 붙일 텍스처 */
export function planeTexture(trimmed: HTMLCanvasElement): GarmentTexture {
  const scale = Math.min(
    1,
    (MAX_TEXTURE_EDGE - EDGE_PADDING * 2) / Math.max(trimmed.width, trimmed.height),
  );
  const width = Math.round(trimmed.width * scale);
  const height = Math.round(trimmed.height * scale);
  const canvas = createCanvas(width + EDGE_PADDING * 2, height + EDGE_PADDING * 2);
  const ctx = getContext2d(canvas);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(trimmed, EDGE_PADDING, EDGE_PADDING, width, height);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, aspect: canvas.width / canvas.height };
}
