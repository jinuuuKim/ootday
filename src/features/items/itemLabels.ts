import type { Category, FitTag, Measurements, Status, Storage, Warmth } from '@/shared/types/item';

export const CATEGORY_OPTIONS: { value: Category; label: string }[] = [
  { value: 'outer', label: '아우터' },
  { value: 'top', label: '상의' },
  { value: 'bottom', label: '하의' },
  { value: 'shoes', label: '신발' },
  { value: 'acc', label: '액세서리' },
];

export const FIT_OPTIONS: { value: FitTag; label: string }[] = [
  { value: 'over', label: '오버' },
  { value: 'regular', label: '레귤러' },
  { value: 'slim', label: '슬림' },
];

export const STATUS_OPTIONS: { value: Status; label: string }[] = [
  { value: 'owned', label: '보유' },
  { value: 'wishlist', label: '위시리스트' },
  { value: 'disposed', label: '처분' },
];

export const STORAGE_OPTIONS: { value: Storage; label: string }[] = [
  { value: 'closet', label: '옷장' },
  { value: 'box', label: '보관함' },
];

export const WARMTH_OPTIONS: { value: Warmth; label: string }[] = [
  { value: 1, label: '아주 얇음' },
  { value: 2, label: '얇음' },
  { value: 3, label: '보통' },
  { value: 4, label: '두꺼움' },
  { value: 5, label: '아주 두꺼움' },
];

export const MEASUREMENT_LABELS: Record<keyof Measurements, string> = {
  shoulder: '어깨 단면',
  chest: '가슴 단면',
  length: '총장',
  sleeve: '소매',
  waist: '허리 단면',
  thigh: '허벅지 단면',
};

/** 카테고리마다 의미 있는 실측 항목만 입력받는다 */
export const MEASUREMENTS_BY_CATEGORY: Record<Category, (keyof Measurements)[]> = {
  outer: ['shoulder', 'chest', 'length', 'sleeve'],
  top: ['shoulder', 'chest', 'length', 'sleeve'],
  bottom: ['waist', 'thigh', 'length'],
  shoes: [],
  acc: [],
};

export function labelOf<T extends string | number>(
  options: { value: T; label: string }[],
  value: T | undefined,
): string {
  return options.find((option) => option.value === value)?.label ?? '';
}

export const MEASUREMENT_KEYS: (keyof Measurements)[] = [
  'shoulder',
  'chest',
  'length',
  'sleeve',
  'waist',
  'thigh',
];
