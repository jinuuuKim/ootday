// SCHEMA.md "Item" 과 1:1로 맞춘다. 바꿀 때는 SCHEMA.md를 먼저 갱신할 것.

export type Category = 'outer' | 'top' | 'bottom' | 'shoes' | 'acc';
export type FitTag = 'over' | 'regular' | 'slim';
export type Status = 'owned' | 'wishlist' | 'disposed';
export type Storage = 'closet' | 'box';
export type Warmth = 1 | 2 | 3 | 4 | 5;

export type Landmark = 'shoulder' | 'chest' | 'waist' | 'hip' | 'knee' | 'ankle';

/** 단위: cm (단면 기준) */
export interface Measurements {
  shoulder?: number;
  chest?: number;
  length?: number;
  sleeve?: number;
  waist?: number;
  thigh?: number;
}

/** MANNEQUIN.md §6 */
export interface Anchor {
  landmark: Landmark;
  /** 신장 대비 비율. 양수 = 위 */
  offsetRatio: number;
  /** 1.0 기본 */
  scale: number;
  /** 신장 대비 비율 */
  offsetX: number;
  /** deg, 정면 기준 */
  rotation: number;
  /** 3B 전환 대비 — 'tshirt' | 'hoodie' | 'pants' … */
  meshType?: string;
}

export interface Item {
  id: string;
  name: string;

  category: Category;
  subcategory?: string;

  brand?: string;
  colorPrimary: string;
  colorSecondary?: string;
  fitTag?: FitTag;
  warmth: Warmth;

  price?: number;
  /** ISO date */
  purchaseDate?: string;
  purchaseFrom?: string;
  /** 참고용 저장만. 자동 조회에 사용하지 않는다 (DECISIONS.md D-003) */
  sourceUrl?: string;

  measurements?: Measurements;

  /** 이미지 Blob 저장소 키. 이미지 자체는 DB에 넣지 않는다 */
  imageOriginal: string;
  imageCutout?: string;
  thumbnail?: string;

  anchor: Anchor;

  status: Status;
  storage: Storage;

  /** ISO datetime */
  createdAt: string;
  updatedAt: string;
}
