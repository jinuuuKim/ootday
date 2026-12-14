// SCHEMA.md "BodyProfile", "Settings"

export interface BodyProfile {
  /** cm — 마네킹 Y축 스케일 */
  height: number;
  /** kg — 마네킹 모프 타겟 보간 */
  weight: number;
  /** 핏 판정용. 마네킹에는 반영하지 않는다 */
  measurements?: {
    shoulder?: number;
    chest?: number;
    waist?: number;
  };
}

export type RecommendationProviderId = 'rule' | 'gemini';

export interface Settings {
  /** 사용자가 설정 화면에서 직접 입력. 코드에 하드코딩 금지 */
  geminiApiKey?: string;
  /** 기본 1 (전날만 제외, DECISIONS.md D-007) */
  cooldownDays: number;
  /** 기상청 격자 좌표 */
  weatherLocation?: { nx: number; ny: number };
  recommendationProvider: RecommendationProviderId;
}
