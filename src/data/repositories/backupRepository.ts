import { SINGLETON_KEY, type OotdayDatabase } from '@/data/db';
import type { Item } from '@/shared/types/item';
import type { Outfit, WearLog } from '@/shared/types/outfit';
import type { BodyProfile, Settings } from '@/shared/types/profile';

export type BackupSnapshot = {
  items: Item[];
  outfits: Outfit[];
  wearLogs: WearLog[];
  bodyProfile?: BodyProfile;
  settings?: Settings;
};

/** 내보내기·가져오기 전용. 모든 테이블을 한 트랜잭션으로 읽고 쓴다 */
export interface BackupRepository {
  readAll(): Promise<BackupSnapshot>;
  /** 같은 id는 덮어쓰고, 백업에 없는 기존 데이터는 그대로 둔다 */
  merge(snapshot: BackupSnapshot): Promise<void>;
}

export class DexieBackupRepository implements BackupRepository {
  private readonly database: OotdayDatabase;

  constructor(database: OotdayDatabase) {
    this.database = database;
  }

  async readAll(): Promise<BackupSnapshot> {
    const db = this.database;
    return db.transaction(
      'r',
      [db.items, db.outfits, db.wearLogs, db.bodyProfile, db.settings],
      async () => ({
        items: await db.items.toArray(),
        outfits: await db.outfits.toArray(),
        wearLogs: await db.wearLogs.toArray(),
        bodyProfile: await db.bodyProfile.get(SINGLETON_KEY),
        settings: await db.settings.get(SINGLETON_KEY),
      }),
    );
  }

  async merge(snapshot: BackupSnapshot): Promise<void> {
    const db = this.database;
    await db.transaction(
      'rw',
      [db.items, db.outfits, db.wearLogs, db.bodyProfile, db.settings],
      async () => {
        await db.items.bulkPut(snapshot.items);
        await db.outfits.bulkPut(snapshot.outfits);
        await db.wearLogs.bulkPut(snapshot.wearLogs);
        if (snapshot.bodyProfile) await db.bodyProfile.put(snapshot.bodyProfile, SINGLETON_KEY);
        if (snapshot.settings) {
          // API 키는 백업에 넣지 않으므로, 기기에 이미 있는 키를 지킨다
          const current = await db.settings.get(SINGLETON_KEY);
          await db.settings.put(
            { ...snapshot.settings, geminiApiKey: current?.geminiApiKey },
            SINGLETON_KEY,
          );
        }
      },
    );
  }
}
