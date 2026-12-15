import type { Anchor, Category } from '@/shared/types/item';

/**
 * 카테고리별 기본 anchor. MANNEQUIN.md §6 표 그대로. (M3에서 실측 후 조정)
 * 등록 시 자동으로 채우고, 마네킹 화면(M3)에서 옷마다 보정한다.
 */
const DEFAULT_ANCHORS: Record<Category, Anchor> = {
  top: { landmark: 'shoulder', offsetRatio: 0, scale: 1.0, offsetX: 0, rotation: 0 },
  outer: { landmark: 'shoulder', offsetRatio: 0.01, scale: 1.05, offsetX: 0, rotation: 0 },
  bottom: { landmark: 'waist', offsetRatio: 0, scale: 1.0, offsetX: 0, rotation: 0 },
  shoes: { landmark: 'ankle', offsetRatio: -0.03, scale: 1.0, offsetX: 0, rotation: 0 },
  acc: { landmark: 'chest', offsetRatio: 0, scale: 0.4, offsetX: 0, rotation: 0 },
};

export function defaultAnchor(category: Category): Anchor {
  return { ...DEFAULT_ANCHORS[category] };
}
