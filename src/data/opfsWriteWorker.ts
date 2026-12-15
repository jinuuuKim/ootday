// OPFS 쓰기 워커. FileSystemFileHandle.createWritable이 없는 Safari용 대체 경로.
// createSyncAccessHandle은 워커에서만 쓸 수 있다.

type WriteRequest = { id: number; directory: string; name: string; data: ArrayBuffer };

type SyncAccessHandle = {
  write(buffer: ArrayBuffer, options?: { at: number }): number;
  truncate(size: number): void;
  flush(): void;
  close(): void;
};

type SyncCapableFileHandle = FileSystemFileHandle & {
  createSyncAccessHandle?: () => Promise<SyncAccessHandle>;
};

async function write(request: WriteRequest): Promise<void> {
  const root = await navigator.storage.getDirectory();
  const directory = await root.getDirectoryHandle(request.directory, { create: true });
  const handle: SyncCapableFileHandle = await directory.getFileHandle(request.name, {
    create: true,
  });
  if (typeof handle.createSyncAccessHandle !== 'function') {
    throw new Error('OPFS sync access handle unsupported');
  }
  const access = await handle.createSyncAccessHandle();
  try {
    access.truncate(0);
    access.write(request.data, { at: 0 });
    access.flush();
  } finally {
    access.close();
  }
}

async function handle(request: WriteRequest): Promise<void> {
  try {
    await write(request);
    self.postMessage({ id: request.id });
  } catch (error) {
    self.postMessage({ id: request.id, error: String(error) });
  }
}

self.onmessage = (event: MessageEvent<WriteRequest>) => {
  void handle(event.data);
};
