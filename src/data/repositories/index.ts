import { db } from '@/data/db';
import { DexieBackupRepository, type BackupRepository } from './backupRepository';
import { DexieItemRepository } from './dexieItemRepository';
import { DexieOutfitRepository } from './dexieOutfitRepository';
import type { ItemRepository } from './itemRepository';
import type { OutfitRepository } from './outfitRepository';

// 앱 전체가 쓰는 repository 인스턴스. 구현 교체는 여기 한 곳에서만 한다.
export const itemRepository: ItemRepository = new DexieItemRepository(db);
export const outfitRepository: OutfitRepository = new DexieOutfitRepository(db);
export const backupRepository: BackupRepository = new DexieBackupRepository(db);

export type { BackupRepository, BackupSnapshot } from './backupRepository';
export type { ItemPatch, ItemRepository, NewItem } from './itemRepository';
export type { OutfitInput, OutfitRepository } from './outfitRepository';
