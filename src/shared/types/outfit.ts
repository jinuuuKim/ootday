// SCHEMA.md "Outfit", "WearLog"

export type OutfitSource = 'manual' | 'ai';

export interface WeatherSnapshot {
  tempMin: number;
  tempMax: number;
  precip: number;
}

export interface Outfit {
  id: string;
  /** ISO date. 없으면 날짜 없이 저장만 한 조합 */
  date?: string;
  itemIds: string[];
  source: OutfitSource;
  weatherSnapshot?: WeatherSnapshot;
  memo?: string;
  /** 마네킹 합성 결과 캐시 (Blob 저장소 키) */
  thumbnail?: string;
  /** ISO datetime */
  createdAt: string;
}

/** Outfit에서 파생 가능하지만 착용 횟수 쿼리 성능을 위해 분리 */
export interface WearLog {
  id: string;
  itemId: string;
  /** ISO date */
  date: string;
  outfitId: string;
}
