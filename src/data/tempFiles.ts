import { toArrayBufferView } from '@/shared/lib/bytes';

/**
 * 백업 ZIP처럼 큰 파일을 메모리에 다 올리지 않고 OPFS 임시 파일에 이어 쓴다.
 * 아이폰에서 사진 수백 장을 메모리로 묶으면 탭이 죽는다.
 * createWritable이 없는 브라우저는 메모리로 모은다 (사진이 적으면 문제없음).
 */
export type ChunkSink = {
  write: (chunk: Uint8Array) => Promise<void>;
  /** 다 쓴 결과 파일. OPFS면 디스크 기반 File이라 메모리를 거의 안 쓴다 */
  finish: () => Promise<File>;
  abort: () => Promise<void>;
};

const TEMP_DIRECTORY = 'temp';

export async function createChunkSink(fileName: string, type: string): Promise<ChunkSink> {
  const root = await navigator.storage.getDirectory();
  const directory = await root.getDirectoryHandle(TEMP_DIRECTORY, { create: true });
  // 지난번 내보내기 파일이 쌓이지 않게 비운다 (공유가 끝난 뒤라 더 이상 필요 없다)
  const oldNames: string[] = [];
  for await (const name of directory.keys()) oldNames.push(name);
  for (const name of oldNames) await directory.removeEntry(name);
  const handle = await directory.getFileHandle(fileName, { create: true });

  if (typeof handle.createWritable === 'function') {
    const writable = await handle.createWritable();
    return {
      write: async (chunk) => {
        await writable.write(toArrayBufferView(chunk));
      },
      finish: async () => {
        await writable.close();
        const file = await handle.getFile();
        return new File([file], fileName, { type });
      },
      abort: async () => {
        await writable.abort();
      },
    };
  }

  const chunks: Uint8Array[] = [];
  return {
    write: async (chunk) => {
      chunks.push(chunk);
      await Promise.resolve();
    },
    finish: async () => {
      await Promise.resolve();
      return new File(chunks.map(toArrayBufferView), fileName, { type });
    },
    abort: async () => {
      chunks.length = 0;
      await Promise.resolve();
    },
  };
}
