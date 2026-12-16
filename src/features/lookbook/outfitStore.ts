import { create } from 'zustand';
import { outfitRepository, type OutfitInput } from '@/data/repositories';
import type { Outfit } from '@/shared/types/outfit';

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

type OutfitState = {
  /** 날짜 → 그날의 코디 (하루 하나, D-019) */
  byDate: Record<string, Outfit>;
  status: LoadStatus;
  errorMessage?: string;
  load: () => Promise<void>;
  save: (input: OutfitInput) => Promise<Outfit>;
  removeByDate: (date: string) => Promise<void>;
};

function indexByDate(outfits: Outfit[]): Record<string, Outfit> {
  const byDate: Record<string, Outfit> = {};
  for (const outfit of outfits) {
    if (outfit.date) byDate[outfit.date] = outfit;
  }
  return byDate;
}

/**
 * 룩북 화면들이 같은 코디 목록을 본다. 옷을 지우면 repository가 코디를 고치므로
 * 룩북 화면에 들어올 때마다 load()로 다시 읽는다.
 */
export const useOutfitStore = create<OutfitState>()((set) => ({
  byDate: {},
  status: 'idle',

  load: async () => {
    set((state) => ({
      status: state.status === 'ready' ? 'ready' : 'loading',
      errorMessage: undefined,
    }));
    try {
      const outfits = await outfitRepository.findAll();
      set({ byDate: indexByDate(outfits), status: 'ready' });
    } catch (error) {
      set({
        status: 'error',
        errorMessage: `코디 기록을 불러오지 못했습니다. 새로고침해 주세요. (${String(error)})`,
      });
    }
  },

  save: async (input) => {
    const outfit = await outfitRepository.saveForDate(input);
    set((state) => ({ byDate: { ...state.byDate, [input.date]: outfit } }));
    return outfit;
  },

  removeByDate: async (date) => {
    await outfitRepository.removeByDate(date);
    set((state) => {
      const { [date]: _removed, ...rest } = state.byDate;
      return { byDate: rest };
    });
  },
}));

/** 옷 id → { 착용 횟수, 마지막 착용일 }. 오늘 이후로 미리 적어둔 코디는 세지 않는다 */
export function wearStats(
  byDate: Record<string, Outfit>,
  until: string,
): Map<string, { count: number; lastDate: string }> {
  const stats = new Map<string, { count: number; lastDate: string }>();
  for (const [date, outfit] of Object.entries(byDate)) {
    if (date > until) continue;
    for (const itemId of outfit.itemIds) {
      const current = stats.get(itemId);
      stats.set(itemId, {
        count: (current?.count ?? 0) + 1,
        lastDate: current && current.lastDate > date ? current.lastDate : date,
      });
    }
  }
  return stats;
}
