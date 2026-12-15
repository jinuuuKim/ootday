import { createId } from '@/shared/lib/id';

/**
 * 이미지 파일 저장소. DB에는 여기서 받은 키만 저장한다 (CLAUDE.md 절대 규칙 5).
 * 웹은 OPFS(Origin Private File System). M2 Tauri에서는 실제 파일 시스템 구현으로 바꾼다.
 */
export interface BlobStore {
  put(key: string, blob: Blob): Promise<void>;
  get(key: string): Promise<Blob | undefined>;
  remove(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

export function createImageKey(type: 'image/jpeg' | 'image/png'): string {
  return `${createId()}.${type === 'image/png' ? 'png' : 'jpg'}`;
}

const IMAGE_DIRECTORY = 'images';

/** createWritable이 없는 브라우저(구형 Safari)는 워커의 동기 핸들로 쓴다 */
type WriteRequest = { id: number; directory: string; name: string; data: ArrayBuffer };
type WriteResponse = { id: number; error?: string };

class OpfsBlobStore implements BlobStore {
  private directoryPromise: Promise<FileSystemDirectoryHandle> | undefined;
  private worker: Worker | undefined;
  private nextRequestId = 0;
  private readonly pending = new Map<number, (response: WriteResponse) => void>();

  private async directory(): Promise<FileSystemDirectoryHandle> {
    if (!('storage' in navigator) || typeof navigator.storage.getDirectory !== 'function') {
      throw new Error(
        '이 브라우저는 사진 저장(OPFS)을 지원하지 않습니다. 최신 Safari·Chrome에서 https 주소로 열어주세요.',
      );
    }
    this.directoryPromise ??= (async () => {
      const root = await navigator.storage.getDirectory();
      return root.getDirectoryHandle(IMAGE_DIRECTORY, { create: true });
    })();
    return this.directoryPromise;
  }

  async put(key: string, blob: Blob): Promise<void> {
    const directory = await this.directory();
    const handle = await directory.getFileHandle(key, { create: true });
    if (typeof handle.createWritable === 'function') {
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return;
    }
    await this.writeWithWorker(key, await blob.arrayBuffer());
  }

  async get(key: string): Promise<Blob | undefined> {
    const directory = await this.directory();
    try {
      const handle = await directory.getFileHandle(key);
      return await handle.getFile();
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotFoundError') return undefined;
      throw error;
    }
  }

  async remove(key: string): Promise<void> {
    const directory = await this.directory();
    try {
      await directory.removeEntry(key);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotFoundError') return;
      throw error;
    }
  }

  async keys(): Promise<string[]> {
    const directory = await this.directory();
    const names: string[] = [];
    for await (const name of directory.keys()) {
      names.push(name);
    }
    return names;
  }

  private async writeWithWorker(name: string, data: ArrayBuffer): Promise<void> {
    this.worker ??= this.createWorker();
    const id = this.nextRequestId++;
    const response = await new Promise<WriteResponse>((resolve) => {
      this.pending.set(id, resolve);
      const request: WriteRequest = { id, directory: IMAGE_DIRECTORY, name, data };
      this.worker?.postMessage(request, [data]);
    });
    if (response.error) {
      throw new Error(`사진을 저장하지 못했습니다. 저장공간을 확인하세요. (${response.error})`);
    }
  }

  private createWorker(): Worker {
    const worker = new Worker(new URL('./opfsWriteWorker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (event: MessageEvent<WriteResponse>) => {
      const resolve = this.pending.get(event.data.id);
      this.pending.delete(event.data.id);
      resolve?.(event.data);
    };
    return worker;
  }
}

export const blobStore: BlobStore = new OpfsBlobStore();
