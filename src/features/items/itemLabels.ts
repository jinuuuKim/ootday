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

/**
 * 세부 종류. DB(`subcategory`)엔 id를 저장한다 — 이름을 바꿔도 기존 데이터가 깨지지 않게 (D-018).
 * 마네킹 메쉬 선택·레이어링 예외 규칙(MANNEQUIN.md)도 이 id로 판단한다.
 */
export type SubcategoryOption = { value: string; label: string };

export const SUBCATEGORY_OPTIONS: Record<Category, SubcategoryOption[]> = {
  outer: [
    { value: 'short_padding', label: '숏패딩/헤비 아우터' },
    { value: 'long_padding', label: '롱패딩' },
    { value: 'coat', label: '코트' },
    { value: 'blouson', label: '블루종/MA-1' },
    { value: 'blazer', label: '블레이저' },
    { value: 'leather_jacket', label: '레더/라이더스' },
    { value: 'trucker_jacket', label: '트러커 재킷' },
    { value: 'cardigan', label: '가디건' },
    { value: 'hood_zipup', label: '후드 집업' },
    { value: 'windbreaker', label: '바람막이/아노락' },
    { value: 'fleece', label: '플리스' },
    { value: 'vest', label: '베스트' },
  ],
  top: [
    { value: 'short_sleeve_tee', label: '반팔 티셔츠' },
    { value: 'long_sleeve_tee', label: '긴팔 티셔츠' },
    { value: 'sleeveless', label: '민소매' },
    { value: 'knit', label: '니트' },
    { value: 'shirt', label: '셔츠/블라우스' },
    { value: 'sweatshirt', label: '맨투맨' },
    { value: 'hoodie', label: '후드 티셔츠' },
    { value: 'polo', label: '카라 티셔츠' },
  ],
  bottom: [
    { value: 'denim', label: '데님' },
    { value: 'slacks', label: '슬랙스' },
    { value: 'cotton_pants', label: '코튼 팬츠' },
    { value: 'jogger', label: '트레이닝/조거' },
    { value: 'shorts', label: '숏 팬츠' },
    { value: 'skirt', label: '스커트' },
  ],
  shoes: [
    { value: 'sneakers', label: '스니커즈' },
    { value: 'running', label: '러닝화' },
    { value: 'loafers', label: '구두/로퍼' },
    { value: 'boots', label: '부츠' },
    { value: 'sandals', label: '샌들/슬리퍼' },
  ],
  acc: [
    { value: 'hat', label: '모자' },
    { value: 'bag', label: '가방' },
    { value: 'muffler', label: '머플러/스카프' },
    { value: 'belt', label: '벨트' },
    { value: 'socks', label: '양말' },
    { value: 'jewelry', label: '주얼리/시계' },
    { value: 'eyewear', label: '안경/선글라스' },
  ],
};

/** 목록에 없는 값(예전에 직접 입력한 글자)은 그대로 보여준다 */
export function subcategoryLabel(category: Category, value: string | undefined): string {
  if (!value) return '';
  return SUBCATEGORY_OPTIONS[category].find((option) => option.value === value)?.label ?? value;
}
