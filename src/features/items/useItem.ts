import type { Item } from '@/shared/types/item';
import { useItemStore } from './itemStore';

/** 상세·수정 화면용. 목록을 아직 못 불러왔으면 loading */
export function useItem(id: string): { item: Item | undefined; isLoading: boolean } {
  const item = useItemStore((state) => state.items.find((candidate) => candidate.id === id));
  const status = useItemStore((state) => state.status);
  return { item, isLoading: status === 'idle' || status === 'loading' };
}
