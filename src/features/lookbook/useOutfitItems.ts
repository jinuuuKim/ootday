import { useItemStore } from '@/features/items/itemStore';
import type { Item } from '@/shared/types/item';

/** 코디가 가리키는 옷 중 아직 있는 것만, 코디에 담은 순서대로 */
export function useOutfitItems(itemIds: string[] | undefined): Item[] {
  const items = useItemStore((state) => state.items);
  if (!itemIds) return [];
  const byId = new Map(items.map((item) => [item.id, item]));
  return itemIds.map((id) => byId.get(id)).filter((item): item is Item => !!item);
}
