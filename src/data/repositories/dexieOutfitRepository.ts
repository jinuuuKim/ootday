import type { OotdayDatabase } from '@/data/db';
import { createId } from '@/shared/lib/id';
import type { Outfit, WearLog } from '@/shared/types/outfit';
import type { OutfitInput, OutfitRepository } from './outfitRepository';

export class DexieOutfitRepository implements OutfitRepository {
  private readonly database: OotdayDatabase;

  constructor(database: OotdayDatabase) {
    this.database = database;
  }

  async findAll(): Promise<Outfit[]> {
    return this.database.outfits.orderBy('date').toArray();
  }

  async saveForDate(input: OutfitInput): Promise<Outfit> {
    const db = this.database;
    return db.transaction('rw', [db.outfits, db.wearLogs], async () => {
      const existing = await db.outfits.where('date').equals(input.date).first();
      const outfit: Outfit = {
        ...existing,
        id: existing?.id ?? createId(),
        date: input.date,
        itemIds: [...new Set(input.itemIds)],
        source: existing?.source ?? 'manual',
        memo: input.memo,
        // TODO(M3): 옷 구성이 바뀌면 마네킹 합성 캐시(thumbnail)를 지우고 Blob도 정리한다
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      };
      await db.outfits.put(outfit);
      await db.wearLogs.where('outfitId').equals(outfit.id).delete();
      await db.wearLogs.bulkAdd(wearLogsOf(outfit));
      return outfit;
    });
  }

  async removeByDate(date: string): Promise<void> {
    const db = this.database;
    await db.transaction('rw', [db.outfits, db.wearLogs], async () => {
      const outfits = await db.outfits.where('date').equals(date).toArray();
      for (const outfit of outfits) {
        await db.wearLogs.where('outfitId').equals(outfit.id).delete();
        await db.outfits.delete(outfit.id);
      }
    });
  }

  async removeItemReferences(itemId: string): Promise<void> {
    const db = this.database;
    await db.transaction('rw', [db.outfits, db.wearLogs], async () => {
      await db.wearLogs.where('itemId').equals(itemId).delete();
      // 코디는 많아야 하루 하나라 전체를 훑어도 충분히 빠르다
      const outfits = await db.outfits
        .filter((outfit) => outfit.itemIds.includes(itemId))
        .toArray();
      for (const outfit of outfits) {
        const itemIds = outfit.itemIds.filter((id) => id !== itemId);
        if (itemIds.length === 0) await db.outfits.delete(outfit.id);
        else await db.outfits.put({ ...outfit, itemIds });
      }
    });
  }
}

function wearLogsOf(outfit: Outfit): WearLog[] {
  const { date } = outfit;
  if (!date) return [];
  return outfit.itemIds.map((itemId) => ({ id: createId(), itemId, date, outfitId: outfit.id }));
}
