import type { Item, Status } from '@/shared/types/item';

/** 저장 시 repository가 채우는 필드를 뺀 입력값 */
export type NewItem = Omit<Item, 'id' | 'createdAt' | 'updatedAt'>;
export type ItemPatch = Partial<NewItem>;

/**
 * 옷 데이터 접근 인터페이스. 구현을 바꿔도(Dexie → 다른 DB) 호출부는 그대로 둔다.
 * DECISIONS.md D-005
 */
export interface ItemRepository {
  findAll(): Promise<Item[]>;
  findById(id: string): Promise<Item | undefined>;
  findByStatus(status: Status): Promise<Item[]>;
  create(input: NewItem): Promise<Item>;
  update(id: string, patch: ItemPatch): Promise<Item>;
  /** 썸네일만 바꾼다. 내용 수정이 아니므로 updatedAt(목록 순서)은 그대로 둔다 */
  setThumbnail(id: string, thumbnail: string): Promise<void>;
  remove(id: string): Promise<void>;
}
