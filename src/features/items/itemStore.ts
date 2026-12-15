import { create } from 'zustand';
import { itemRepository } from '@/data/repositories';
import type { Item } from '@/shared/types/item';
import {
  createItem,
  deleteItem,
  updateItem,
  type CutoutChange,
  type ItemFields,
  type NewItemImages,
} from './itemService';

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

type ItemState = {
  items: Item[];
  status: LoadStatus;
  errorMessage?: string;
  load: () => Promise<void>;
  add: (fields: ItemFields, images: NewItemImages) => Promise<Item>;
  edit: (item: Item, fields: ItemFields, cutoutChange?: CutoutChange) => Promise<Item>;
  remove: (item: Item) => Promise<void>;
};

/** 목록·상세·수정 화면이 같은 옷 목록을 본다. DB 접근은 repository/서비스를 거친다 */
export const useItemStore = create<ItemState>()((set) => ({
  items: [],
  status: 'idle',

  load: async () => {
    set({ status: 'loading', errorMessage: undefined });
    try {
      const items = await itemRepository.findAll();
      set({ items, status: 'ready' });
    } catch (error) {
      set({
        status: 'error',
        errorMessage: `옷 목록을 불러오지 못했습니다. 새로고침해 주세요. (${String(error)})`,
      });
    }
  },

  add: async (fields, images) => {
    const item = await createItem(fields, images);
    set((state) => ({ items: [item, ...state.items] }));
    return item;
  },

  edit: async (item, fields, cutoutChange) => {
    const updated = await updateItem(item, fields, cutoutChange);
    set((state) => ({
      items: [updated, ...state.items.filter((existing) => existing.id !== updated.id)],
    }));
    return updated;
  },

  remove: async (item) => {
    await deleteItem(item);
    set((state) => ({ items: state.items.filter((existing) => existing.id !== item.id) }));
  },
}));
