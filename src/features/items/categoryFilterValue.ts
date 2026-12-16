import type { Category, Item } from '@/shared/types/item';

export type CategoryFilterValue = {
  category: Category | 'all'; /** 세부 종류 id 또는 'all' */
  subcategory: string;
};

export const ALL_CATEGORIES: CategoryFilterValue = { category: 'all', subcategory: 'all' };

export function matchesCategoryFilter(item: Item, filter: CategoryFilterValue): boolean {
  return (
    (filter.category === 'all' || item.category === filter.category) &&
    (filter.subcategory === 'all' || item.subcategory === filter.subcategory)
  );
}
