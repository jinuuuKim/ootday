import { Unzip, UnzipInflate, UnzipPassThrough, type UnzipFile } from 'fflate';
import { blobStore } from '@/data/blobs';
import { backupRepository } from '@/data/repositories';
import { toArrayBufferView } from '@/shared/lib/bytes';
import { IMAGE_PREFIX, MANIFEST_NAME, parseManifest, type BackupManifest } from './backupFormat';

export type ImportProgress = { images: number };
export type ImportResult = { items: number; images: number; exportedAt: string };

/** blobStore 키 형식. 이 모양이 아닌 파일 이름은 백업에서 온 것이 아니므로 무시한다 */
const IMAGE_KEY_PATTERN = /^[0-9a-f-]{36}\.(jpg|png)$/;

type CompletedEntry = { name: string; data: Blob };

/**
 * 내보낸 ZIP을 복원한다. 같은 id는 덮어쓰고, 기기에만 있는 옷은 그대로 둔다.
 * ZIP을 조금씩 읽어 파일 하나 단위로 저장하므로 큰 백업도 메모리를 적게 쓴다.
 * manifest가 ZIP 맨 앞에 있으므로, 형식이 틀리면 사진을 쓰기 전에 멈춘다.
 */
export async function importBackup(
  file: File,
  onProgress?: (progress: ImportProgress) => void,
): Promise<ImportResult> {
  let manifest: BackupManifest | undefined;
  let imageCount = 0;
  const completed: CompletedEntry[] = [];
  let entryError: Error | null = null;

  const unzip = new Unzip((entry: UnzipFile) => {
    const isManifest = entry.name === MANIFEST_NAME;
    const imageKey = entry.name.startsWith(IMAGE_PREFIX)
      ? entry.name.slice(IMAGE_PREFIX.length)
      : undefined;
    if (!isManifest && !(imageKey && IMAGE_KEY_PATTERN.test(imageKey))) return;

    const parts: Uint8Array[] = [];
    entry.ondata = (error, chunk, isFinal) => {
      if (error) {
        entryError = error;
        return;
      }
      parts.push(chunk);
      if (isFinal)
        completed.push({ name: entry.name, data: new Blob(parts.map(toArrayBufferView)) });
    };
    entry.start();
  });
  unzip.register(UnzipPassThrough);
  unzip.register(UnzipInflate);

  const handleCompleted = async () => {
    if (entryError) throw entryError;
    for (let entry = completed.shift(); entry; entry = completed.shift()) {
      if (entry.name === MANIFEST_NAME) {
        manifest = parseManifest(await entry.data.text());
        continue;
      }
      if (!manifest) {
        throw new Error('백업 파일에 manifest.json이 없거나 순서가 잘못됐습니다.');
      }
      await blobStore.put(entry.name.slice(IMAGE_PREFIX.length), entry.data);
      imageCount += 1;
      onProgress?.({ images: imageCount });
    }
  };

  const reader = file.stream().getReader();
  try {
    for (let result = await reader.read(); !result.done; result = await reader.read()) {
      unzip.push(result.value);
      await handleCompleted();
    }
    unzip.push(new Uint8Array(0), true);
    await handleCompleted();
  } catch (error) {
    await reader.cancel();
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`백업을 불러오지 못했습니다. ${detail}`, { cause: error });
  }

  if (!manifest) {
    throw new Error('백업을 불러오지 못했습니다. OOTDay 백업 ZIP 파일인지 확인하세요.');
  }
  await backupRepository.merge(manifest.data);
  return { items: manifest.data.items.length, images: imageCount, exportedAt: manifest.exportedAt };
}
