import { Dexie, type EntityTable, type Table } from 'dexie';
import type { Item } from '@/shared/types/item';
import type { Outfit, WearLog } from '@/shared/types/outfit';
import type { BodyProfile, Settings } from '@/shared/types/profile';

/** bodyProfile / settings 테이블은 단일 레코드라 이 키 하나만 쓴다 */
export const SINGLETON_KEY = 'me';

/**
 * Dexie 인스턴스. 앱 코드에서 직접 쓰지 말고 repository를 거친다 (CONVENTIONS.md "데이터 접근").
 * 인덱스는 실제로 조회·정렬에 쓰는 필드만 건다. 스키마를 바꾸면 version을 올리고 SCHEMA.md를 갱신한다.
 */
export class OotdayDatabase extends Dexie {
  items!: EntityTable<Item, 'id'>;
  outfits!: EntityTable<Outfit, 'id'>;
  wearLogs!: EntityTable<WearLog, 'id'>;
  bodyProfile!: Table<BodyProfile, string>;
  settings!: Table<Settings, string>;

  constructor() {
    super('ootday');

    this.version(1).stores({
      items: 'id, category, status, brand, updatedAt',
      outfits: 'id, date',
      wearLogs: 'id, itemId, date, outfitId, [itemId+date]',
      // 키를 레코드 밖에서 지정하는 단일 레코드 테이블
      bodyProfile: '',
      settings: '',
    });
  }
}

export const db = new OotdayDatabase();
