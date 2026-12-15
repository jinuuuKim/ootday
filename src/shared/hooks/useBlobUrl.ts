import { useEffect, useState } from 'react';
import { blobStore } from '@/data/blobs';

/**
 * 저장소 키 → <img src>에 넣을 object URL. 화면에서 사라지면 URL을 해제해 메모리를 돌려준다.
 */
export function useBlobUrl(key: string | undefined): string | undefined {
  const [state, setState] = useState<{ key: string; url: string } | undefined>();

  useEffect(() => {
    if (!key) return;
    let isCancelled = false;
    let url: string | undefined;
    const load = async () => {
      const blob = await blobStore.get(key);
      if (isCancelled || !blob) return;
      url = URL.createObjectURL(blob);
      setState({ key, url });
    };
    void load();
    return () => {
      isCancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [key]);

  return state && state.key === key ? state.url : undefined;
}
