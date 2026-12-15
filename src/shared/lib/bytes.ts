/**
 * fflate 등이 주는 Uint8Array(버퍼 타입 미지정)를 Blob·파일 쓰기에 넘길 수 있는 형태로 바꾼다.
 * 보통 ArrayBuffer 기반이라 복사 없이 같은 메모리를 가리키고, SharedArrayBuffer일 때만 복사한다.
 */
export function toArrayBufferView(chunk: Uint8Array): Uint8Array<ArrayBuffer> {
  if (chunk.buffer instanceof ArrayBuffer) {
    return new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength);
  }
  return new Uint8Array(chunk);
}
