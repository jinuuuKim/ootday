import { useEffect, useState } from 'react';
import { blobStore } from '@/data/blobs';
import { blobToCanvas, frameCutout } from '@/shared/lib/image';
import type { Item } from '@/shared/types/item';
import { CanvasPreview } from '@/shared/ui/CanvasPreview';
import { ItemThumbnail } from './ItemThumbnail';

/** 상세 사진 한 변. 화면 폭(최대 448px) × 레티나 2배 정도 */
const DETAIL_FRAME_SIZE = 900;

/**
 * 옷 상세 사진. 누끼는 썸네일과 같은 틀(frameCutout)에 맞춰 그려서
 * 원본 사진에서 옷이 얼마나 크게 찍혔든 상세에서 같은 크기로 보인다. 누끼가 없으면 원본.
 */
export function ItemPhoto({ item }: { item: Item }) {
  const [framed, setFramed] = useState<HTMLCanvasElement | null>();
  const cutoutKey = item.imageCutout;

  useEffect(() => {
    if (!cutoutKey) return;
    let isCancelled = false;
    const load = async () => {
      const blob = await blobStore.get(cutoutKey);
      const canvas = blob ? frameCutout(await blobToCanvas(blob), DETAIL_FRAME_SIZE) : null;
      if (!isCancelled) setFramed(canvas);
    };
    load().catch(() => {
      if (!isCancelled) setFramed(null);
    });
    return () => {
      isCancelled = true;
    };
  }, [cutoutKey]);

  if (!cutoutKey || framed === null) {
    return <ItemThumbnail imageKey={cutoutKey ?? item.imageOriginal} alt={item.name} />;
  }
  if (!framed) return <div className="h-full w-full animate-pulse rounded-xl bg-accent-soft" />;
  return <CanvasPreview canvas={framed} className="h-full w-full" />;
}
