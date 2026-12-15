import { Zip, ZipDeflate, ZipPassThrough } from 'fflate';
import { blobStore } from '@/data/blobs';
import { backupRepository } from '@/data/repositories';
import { createChunkSink } from '@/data/tempFiles';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  collectImageKeys,
  IMAGE_PREFIX,
  MANIFEST_NAME,
  type BackupManifest,
} from './backupFormat';

export type ExportProgress = { done: number; total: number };

const LAST_EXPORT_KEY = 'ootday.lastExportAt';

function timestampForFileName(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
}

/**
 * 전체 데이터 + 이미지를 ZIP 하나로 만든다 (DECISIONS.md D-005 필수 동반 조치).
 * 이미 압축된 JPEG·PNG는 다시 압축하지 않고 그대로 담는다 (시간만 들고 크기는 거의 안 줄어든다).
 */
export async function exportBackup(onProgress?: (progress: ExportProgress) => void): Promise<File> {
  const now = new Date();
  const snapshot = await backupRepository.readAll();
  // Gemini API 키는 백업 파일에 넣지 않는다. 파일이 공유되거나 유출될 수 있다
  const manifest: BackupManifest = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    data: {
      ...snapshot,
      settings: snapshot.settings && { ...snapshot.settings, geminiApiKey: undefined },
    },
  };
  const imageKeys = collectImageKeys(snapshot);
  const fileName = `ootday-backup-${timestampForFileName(now)}.zip`;
  const sink = await createChunkSink(fileName, 'application/zip');

  const pending: Uint8Array[] = [];
  let zipError: Error | null = null;
  const zip = new Zip((error, chunk) => {
    if (error) zipError = error;
    else pending.push(chunk);
  });
  const drain = async () => {
    for (let chunk = pending.shift(); chunk; chunk = pending.shift()) {
      await sink.write(chunk);
    }
    if (zipError) throw zipError;
  };

  try {
    const manifestEntry = new ZipDeflate(MANIFEST_NAME, { level: 6 });
    zip.add(manifestEntry);
    manifestEntry.push(new TextEncoder().encode(JSON.stringify(manifest)), true);
    await drain();

    let done = 0;
    onProgress?.({ done, total: imageKeys.length });
    for (const key of imageKeys) {
      const blob = await blobStore.get(key);
      // 파일이 없어진 이미지는 건너뛴다 (가져올 때 해당 옷은 사진 없이 복원된다)
      if (blob) {
        const entry = new ZipPassThrough(`${IMAGE_PREFIX}${key}`);
        zip.add(entry);
        entry.push(new Uint8Array(await blob.arrayBuffer()), true);
        await drain();
      }
      done += 1;
      onProgress?.({ done, total: imageKeys.length });
    }

    zip.end();
    await drain();
    const file = await sink.finish();
    localStorage.setItem(LAST_EXPORT_KEY, now.toISOString());
    return file;
  } catch (error) {
    await sink.abort();
    throw new Error(
      `백업 파일을 만들지 못했습니다. 저장공간을 확인하고 다시 시도하세요. (${String(error)})`,
      { cause: error },
    );
  }
}

export function getLastExportAt(): Date | undefined {
  const value = localStorage.getItem(LAST_EXPORT_KEY);
  return value ? new Date(value) : undefined;
}

/**
 * 아이폰은 공유 시트("파일에 저장")로, 나머지는 다운로드로 내보낸다.
 * 사용자가 공유 시트를 닫으면 false.
 */
export async function saveBackupFile(file: File): Promise<boolean> {
  // PC(크롬·엣지)도 공유 API가 있지만 다운로드가 자연스러우므로, 터치 기기에서만 공유 시트를 쓴다
  const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
  if (
    isTouchDevice &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file], title: 'OOTDay 백업' });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false;
      // 공유가 막힌 환경이면 다운로드로 넘어간다
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  // 다운로드가 시작될 시간을 준 뒤 해제한다
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
