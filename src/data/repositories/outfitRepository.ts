import type { Outfit } from '@/shared/types/outfit';

export type OutfitInput = {
  /** ISO date */
  date: string;
  itemIds: string[];
  memo?: string;
};

/**
 * 코디(Outfit)·착용 기록(WearLog) 접근 인터페이스.
 * 데일리룩은 하루에 하나다 — 같은 날짜로 저장하면 덮어쓴다 (DECISIONS.md D-019).
 * WearLog는 Outfit을 저장·삭제할 때 같은 트랜잭션에서 함께 맞춘다.
 */
export interface OutfitRepository {
  findAll(): Promise<Outfit[]>;
  saveForDate(input: OutfitInput): Promise<Outfit>;
  removeByDate(date: string): Promise<void>;
  /** 옷을 지울 때: 코디에서 그 옷을 빼고, 옷이 하나도 안 남은 코디는 지운다 */
  removeItemReferences(itemId: string): Promise<void>;
}
