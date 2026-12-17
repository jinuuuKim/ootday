import { defaultAnchor } from '@/shared/lib/anchor';
import type { Category, Item, Landmark } from '@/shared/types/item';

// 옷 사진을 마네킹 앞 어디에, 얼마나 크게 놓을지 (3A, D-025). 순수 계산만 한다.
// 단위 cm, 좌표계 MANNEQUIN.md §3.

/** 기준 신장 (MANNEQUIN.md §3) */
export const BASE_HEIGHT = 175;

/** MANNEQUIN.md §4 랜드마크 높이 (175cm 기본 체형) */
export const LANDMARK_Y: Record<Landmark | 'crown', number> = {
  crown: 175,
  shoulder: 143,
  chest: 130,
  waist: 107,
  hip: 97,
  knee: 50,
  ankle: 8,
};

/** MANNEQUIN.md §5 레이어 순서. 숫자가 클수록 앞(바깥) */
export const LAYER_ORDER: Record<Category, number> = {
  bottom: 1,
  top: 2,
  outer: 3,
  shoes: 4,
  acc: 5,
};

/**
 * 판을 놓을 앞쪽 거리 (몸 중심에서 +z, cm). 안쪽 옷일수록 몸에 가깝게, 바깥 옷은 그 앞에.
 * 몸 표면: 가슴 앞 약 12cm, 엉덩이 앞 약 11cm, 발끝 약 19cm
 */
const FRONT_Z: Record<Category, number> = {
  bottom: 13,
  top: 14.5,
  outer: 16,
  shoes: 20.5,
  acc: 17.5,
};

export type GarmentPlacement = {
  /** 판 가운데 (cm) */
  centerX: number;
  centerY: number;
  frontZ: number;
  width: number;
  height: number;
  layer: number;
};

/**
 * 카테고리별 기본 배치. 기준점(landmark)에 판의 어디를 맞출지(edge)와 기본 크기.
 * 사진에는 실제 치수가 없으므로 높이(cm)를 정하고 폭은 사진 비율로 맞춘다.
 * 실측(measurements.length)이 있으면 그 길이를 높이로 쓴다.
 */
type BaseLayout = {
  landmark: Landmark | 'crown';
  /** 기준점에 판의 윗변(top)·아랫변(bottom)·가운데(center)를 맞춘다 */
  edge: 'top' | 'bottom' | 'center';
  /** 기준점에서 더 올리거나 내리는 값 (cm) */
  shiftY: number;
  shiftX?: number;
  height: number;
};

const CATEGORY_LAYOUT: Record<Category, BaseLayout> = {
  // 목둘레가 어깨선보다 조금 위
  top: { landmark: 'shoulder', edge: 'top', shiftY: 5, height: 70 },
  outer: { landmark: 'shoulder', edge: 'top', shiftY: 6, height: 78 },
  bottom: { landmark: 'waist', edge: 'top', shiftY: 1, height: 100 },
  shoes: { landmark: 'ankle', edge: 'bottom', shiftY: -8, height: 13 },
  acc: { landmark: 'chest', edge: 'center', shiftY: 0, height: 20 },
};

/** 세부 종류로 기본 배치를 바꾸는 경우 (길이가 크게 다르거나 위치가 다른 소품) */
const SUBCATEGORY_LAYOUT: Partial<Record<string, Partial<BaseLayout>>> = {
  long_padding: { height: 115 },
  coat: { height: 100 },
  vest: { height: 62 },
  shorts: { height: 50 },
  skirt: { height: 60 },
  boots: { height: 26 },
  hat: { landmark: 'crown', edge: 'center', shiftY: -1, height: 18 },
  eyewear: { landmark: 'crown', edge: 'center', shiftY: -10, height: 6 },
  muffler: { landmark: 'shoulder', edge: 'top', shiftY: 8, height: 40 },
  belt: { landmark: 'waist', edge: 'center', shiftY: 0, height: 5 },
  bag: { landmark: 'hip', edge: 'center', shiftY: 0, shiftX: 26, height: 32 },
  socks: { landmark: 'ankle', edge: 'bottom', shiftY: -8, height: 16 },
  jewelry: { landmark: 'chest', edge: 'center', shiftY: 0, height: 10 },
};

/** 사진 비율(가로/세로)을 받아 판의 위치·크기를 정한다 */
export function placeGarment(item: Item, imageAspect: number): GarmentPlacement {
  const layout: BaseLayout = {
    ...CATEGORY_LAYOUT[item.category],
    ...(item.subcategory ? SUBCATEGORY_LAYOUT[item.subcategory] : undefined),
  };
  const fallbackAnchor = defaultAnchor(item.category);
  const anchor = item.anchor;

  // 저장된 anchor는 "기본값에서 얼마나 옮겼나"로 해석한다. 기본값 그대로면 위 표의 배치가 된다
  // (M4 보정 UI가 anchor를 바꾸면 그만큼 움직인다)
  const scale = anchor.scale / fallbackAnchor.scale;
  const moveY = (anchor.offsetRatio - fallbackAnchor.offsetRatio) * BASE_HEIGHT;
  const moveX = (anchor.offsetX - fallbackAnchor.offsetX) * BASE_HEIGHT;

  const measuredLength =
    item.category !== 'shoes' && item.category !== 'acc' ? item.measurements?.length : undefined;
  const height = (measuredLength ?? layout.height) * scale;
  const width = height * imageAspect;

  const anchorY = LANDMARK_Y[layout.landmark] + layout.shiftY + moveY;
  const centerY =
    layout.edge === 'top'
      ? anchorY - height / 2
      : layout.edge === 'bottom'
        ? anchorY + height / 2
        : anchorY;

  return {
    centerX: (layout.shiftX ?? 0) + moveX,
    centerY,
    frontZ: FRONT_Z[item.category],
    width,
    height,
    layer: LAYER_ORDER[item.category],
  };
}
