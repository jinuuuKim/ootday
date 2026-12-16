import { blobStore, createImageKey } from '@/data/blobs';
import { itemRepository, outfitRepository, type NewItem } from '@/data/repositories';
import type { Item } from '@/shared/types/item';

/** 폼에서 입력받는 필드 (이미지 키는 서비스가 채운다) */
export type ItemFields = Omit<NewItem, 'imageOriginal' | 'imageCutout' | 'thumbnail'>;

export type NewItemImages = {
  original: Blob;
  /** 원본과 같은 크기·정렬의 투명 PNG. 다시 보정할 수 있도록 여백을 자르지 않는다 */
  cutout?: Blob;
  thumbnail: Blob;
};

/** 수정 시 누끼를 바꿨을 때만 넘긴다. cutout: null 은 "누끼 없이 원본 사용"으로 바꿨다는 뜻 */
export type CutoutChange = { cutout: Blob | null; thumbnail: Blob };

async function removeQuietly(keys: (string | undefined)[]): Promise<void> {
  // 이미지 정리는 실패해도 데이터는 맞으므로 사용자 작업을 막지 않는다 (고아 파일만 남음)
  const existing = keys.filter((key): key is string => Boolean(key));
  await Promise.allSettled(existing.map((key) => blobStore.remove(key)));
}

export async function createItem(fields: ItemFields, images: NewItemImages): Promise<Item> {
  const imageOriginal = createImageKey('image/jpeg');
  const imageCutout = images.cutout ? createImageKey('image/png') : undefined;
  const thumbnail = createImageKey(
    images.thumbnail.type === 'image/png' ? 'image/png' : 'image/jpeg',
  );

  try {
    await blobStore.put(imageOriginal, images.original);
    if (imageCutout && images.cutout) await blobStore.put(imageCutout, images.cutout);
    await blobStore.put(thumbnail, images.thumbnail);
    return await itemRepository.create({ ...fields, imageOriginal, imageCutout, thumbnail });
  } catch (error) {
    await removeQuietly([imageOriginal, imageCutout, thumbnail]);
    throw error;
  }
}

export async function updateItem(
  item: Item,
  fields: ItemFields,
  cutoutChange?: CutoutChange,
): Promise<Item> {
  if (!cutoutChange) {
    return itemRepository.update(item.id, fields);
  }

  const imageCutout = cutoutChange.cutout ? createImageKey('image/png') : undefined;
  const thumbnail = createImageKey(
    cutoutChange.thumbnail.type === 'image/png' ? 'image/png' : 'image/jpeg',
  );
  try {
    if (imageCutout && cutoutChange.cutout) await blobStore.put(imageCutout, cutoutChange.cutout);
    await blobStore.put(thumbnail, cutoutChange.thumbnail);
    const updated = await itemRepository.update(item.id, { ...fields, imageCutout, thumbnail });
    await removeQuietly([item.imageCutout, item.thumbnail]);
    return updated;
  } catch (error) {
    await removeQuietly([imageCutout, thumbnail]);
    throw error;
  }
}

export async function deleteItem(item: Item): Promise<void> {
  // 코디·착용 기록에서 먼저 뺀다. 옷만 지워지고 코디가 없는 옷을 가리키는 상태를 막는다
  await outfitRepository.removeItemReferences(item.id);
  await itemRepository.remove(item.id);
  await removeQuietly([item.imageOriginal, item.imageCutout, item.thumbnail]);
}
