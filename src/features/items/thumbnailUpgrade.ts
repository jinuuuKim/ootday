import { blobStore, createImageKey } from '@/data/blobs';
import { itemRepository } from '@/data/repositories';
import { blobToCanvas, makeThumbnail } from '@/shared/lib/image';

/**
 * 썸네일 만드는 방식이 바뀌면 올린다. 저장된 값보다 크면 기존 옷의 썸네일을 한 번 다시 만든다.
 * 2: 누끼 썸네일을 1:1 틀에 같은 여백으로 맞춤 (아이폰 피드백 — 칸마다 옷 크기가 달라 보임)
 * 3: 반투명 안개·그림자를 영역에서 더 엄격히 빼고 여백 6% → 4% (아직 작게 보이는 옷이 있음)
 */
const THUMBNAIL_VERSION = 3;
const STORAGE_KEY = 'ootday.thumbnailVersion';

/** 동시에 두 번 돌면(개발 모드 StrictMode 등) 썸네일이 고아 파일로 남으므로 한 번만 실행한다 */
let running: Promise<boolean> | undefined;

/** 바뀐 옷이 하나라도 있으면 true (목록을 다시 불러와야 한다) */
export function upgradeThumbnails(): Promise<boolean> {
  running ??= runUpgrade();
  return running;
}

async function runUpgrade(): Promise<boolean> {
  if (Number(localStorage.getItem(STORAGE_KEY) ?? '1') >= THUMBNAIL_VERSION) return false;

  let changed = false;
  for (const item of await itemRepository.findAll()) {
    // 누끼 없는 옷은 원본 JPEG 썸네일이라 방식이 그대로다
    if (!item.imageCutout) continue;
    try {
      const [originalBlob, cutoutBlob] = await Promise.all([
        blobStore.get(item.imageOriginal),
        blobStore.get(item.imageCutout),
      ]);
      if (!originalBlob || !cutoutBlob) continue;
      const original = await blobToCanvas(originalBlob);
      const cutout = await blobToCanvas(cutoutBlob, {
        width: original.width,
        height: original.height,
      });
      const thumbnail = await makeThumbnail(original, cutout);
      const key = createImageKey('image/png');
      await blobStore.put(key, thumbnail);
      await itemRepository.setThumbnail(item.id, key);
      if (item.thumbnail) await blobStore.remove(item.thumbnail).catch(() => undefined);
      changed = true;
    } catch {
      // 한 벌이 실패해도 나머지는 계속한다. 실패한 옷은 예전 썸네일을 그대로 쓴다
    }
  }
  localStorage.setItem(STORAGE_KEY, String(THUMBNAIL_VERSION));
  return changed;
}
