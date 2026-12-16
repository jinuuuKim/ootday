import type { OotdayDatabase } from '@/data/db';
import { createId } from '@/shared/lib/id';
import type { Item, Status } from '@/shared/types/item';
import type { ItemPatch, ItemRepository, NewItem } from './itemRepository';

// TODO(M1): 옷 등록 화면을 붙이면서 실제 데이터로 동작 확인
export class DexieItemRepository implements ItemRepository {
  private readonly database: OotdayDatabase;

  constructor(database: OotdayDatabase) {
    this.database = database;
  }

  async findAll(): Promise<Item[]> {
    return this.database.items.orderBy('updatedAt').reverse().toArray();
  }

  async findById(id: string): Promise<Item | undefined> {
    return this.database.items.get(id);
  }

  async findByStatus(status: Status): Promise<Item[]> {
    return this.database.items.where('status').equals(status).toArray();
  }

  async create(input: NewItem): Promise<Item> {
    const now = new Date().toISOString();
    const item: Item = { ...input, id: createId(), createdAt: now, updatedAt: now };
    await this.database.items.add(item);
    return item;
  }

  async update(id: string, patch: ItemPatch): Promise<Item> {
    const existing = await this.database.items.get(id);
    if (!existing) {
      throw new Error(
        `수정할 옷을 찾을 수 없습니다. 목록을 새로고침한 뒤 다시 시도하세요. (id: ${id})`,
      );
    }
    const updated: Item = { ...existing, ...patch, id, updatedAt: new Date().toISOString() };
    await this.database.items.put(updated);
    return updated;
  }

  async setThumbnail(id: string, thumbnail: string): Promise<void> {
    await this.database.items.update(id, { thumbnail });
  }

  async remove(id: string): Promise<void> {
    await this.database.items.delete(id);
  }
}
