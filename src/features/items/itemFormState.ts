import { defaultAnchor } from '@/shared/lib/anchor';
import type {
  Anchor,
  Category,
  FitTag,
  Measurements,
  Status,
  Storage,
  Warmth,
} from '@/shared/types/item';
import { MEASUREMENT_KEYS, MEASUREMENTS_BY_CATEGORY } from './itemLabels';
import type { ItemFields } from './itemService';

/** 입력 중 값은 문자열로 들고 있다가 저장할 때 숫자로 바꾼다 (빈 칸 = 미입력) */
export type ItemFormState = {
  name: string;
  category: Category;
  subcategory: string;
  brand: string;
  colorPrimary: string;
  colorSecondary: string;
  fitTag: FitTag | '';
  warmth: Warmth;
  price: string;
  purchaseDate: string;
  purchaseFrom: string;
  sourceUrl: string;
  measurements: Record<keyof Measurements, string>;
  status: Status;
  storage: Storage;
};

export type ItemFormErrors = Partial<
  Record<keyof ItemFormState | `measurements.${keyof Measurements}`, string>
>;

const EMPTY_MEASUREMENTS: Record<keyof Measurements, string> = {
  shoulder: '',
  chest: '',
  length: '',
  sleeve: '',
  waist: '',
  thigh: '',
};

const toText = (value: number | string | undefined) => (value === undefined ? '' : String(value));

export function formStateFromFields(fields: ItemFields): ItemFormState {
  const measurements = { ...EMPTY_MEASUREMENTS };
  for (const key of MEASUREMENT_KEYS) {
    measurements[key] = toText(fields.measurements?.[key]);
  }
  return {
    name: fields.name,
    category: fields.category,
    subcategory: fields.subcategory ?? '',
    brand: fields.brand ?? '',
    colorPrimary: fields.colorPrimary,
    colorSecondary: fields.colorSecondary ?? '',
    fitTag: fields.fitTag ?? '',
    warmth: fields.warmth,
    price: toText(fields.price),
    purchaseDate: fields.purchaseDate ?? '',
    purchaseFrom: fields.purchaseFrom ?? '',
    sourceUrl: fields.sourceUrl ?? '',
    measurements,
    status: fields.status,
    storage: fields.storage,
  };
}

export function emptyFields(colorPrimary: string): ItemFields {
  return {
    name: '',
    category: 'top',
    colorPrimary,
    warmth: 3,
    anchor: defaultAnchor('top'),
    status: 'owned',
    storage: 'closet',
  };
}

const optionalText = (value: string) => value.trim() || undefined;

function parsePositiveNumber(value: string): number | undefined | 'invalid' {
  const trimmed = value.trim().replaceAll(',', '');
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 'invalid';
}

/**
 * 폼 값 → 저장용 필드. 오류가 있으면 errors만 돌려준다.
 * anchor는 카테고리가 바뀌었을 때만 새 카테고리 기본값으로 바꾼다 (M3에서 보정한 값을 지키기 위해).
 */
export function fieldsFromFormState(
  state: ItemFormState,
  previous: { category: Category; anchor: Anchor },
): { fields: ItemFields; errors?: undefined } | { fields?: undefined; errors: ItemFormErrors } {
  const errors: ItemFormErrors = {};

  if (!state.name.trim()) errors.name = '이름을 입력하세요.';

  const price = parsePositiveNumber(state.price);
  if (price === 'invalid') errors.price = '숫자만 입력하세요.';

  const sourceUrl = optionalText(state.sourceUrl);
  if (sourceUrl && !/^https?:\/\//i.test(sourceUrl)) {
    errors.sourceUrl = 'http:// 또는 https:// 로 시작하는 주소를 입력하세요.';
  }

  const measurements: Measurements = {};
  for (const key of MEASUREMENTS_BY_CATEGORY[state.category]) {
    const value = parsePositiveNumber(state.measurements[key]);
    if (value === 'invalid') errors[`measurements.${key}`] = '숫자(cm)만 입력하세요.';
    else if (value !== undefined) measurements[key] = value;
  }

  if (Object.keys(errors).length > 0) return { errors };

  return {
    fields: {
      name: state.name.trim(),
      category: state.category,
      subcategory: optionalText(state.subcategory),
      brand: optionalText(state.brand),
      colorPrimary: state.colorPrimary,
      colorSecondary: optionalText(state.colorSecondary),
      fitTag: state.fitTag || undefined,
      warmth: state.warmth,
      price: price === 'invalid' ? undefined : price,
      purchaseDate: optionalText(state.purchaseDate),
      purchaseFrom: optionalText(state.purchaseFrom),
      sourceUrl,
      measurements: Object.keys(measurements).length > 0 ? measurements : undefined,
      anchor:
        state.category === previous.category ? previous.anchor : defaultAnchor(state.category),
      status: state.status,
      storage: state.storage,
    },
  };
}
