import { CATEGORY_OPTIONS } from '@/features/items/itemLabels';
import { useItemStore } from '@/features/items/itemStore';
import type { Item } from '@/shared/types/item';

/** 아우터 → 상의 → 하의 → 신발 → 액세서리. 같은 카테고리 안에서는 담은 순서 */
const CATEGORY_ORDER = new Map(CATEGORY_OPTIONS.map((option, index) => [option.value, index]));

export function sortByCategory(items: Item[]): Item[] {
  return [...items].sort(
    (a, b) => (CATEGORY_ORDER.get(a.category) ?? 0) - (CATEGORY_ORDER.get(b.category) ?? 0),
  );
}

/** 코디가 가리키는 옷 중 아직 있는 것만, 카테고리 순서로 */
export function useOutfitItems(itemIds: string[] | undefined): Item[] {
  const items = useItemStore((state) => state.items);
  if (!itemIds) return [];
  const byId = new Map(items.map((item) => [item.id, item]));
  return sortByCategory(itemIds.map((id) => byId.get(id)).filter((item): item is Item => !!item));
}
