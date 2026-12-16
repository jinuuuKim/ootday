import { navigate } from '@/app/router';
import { ItemThumbnail } from '@/features/items/ItemThumbnail';
import type { Item } from '@/shared/types/item';

/** 코디에 담긴 옷들. 옷장 목록 카드와 같은 모양(흰 사진 칸 + 브랜드·이름) */
export function OutfitItemGrid({ items }: { items: Item[] }) {
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => navigate({ name: 'itemDetail', id: item.id })}
            className="group block w-full text-left"
          >
            <div className="flex aspect-3/4 flex-col overflow-hidden rounded-2xl border border-line transition duration-200 group-active:scale-95">
              <div className="min-h-0 flex-1 bg-paper p-2">
                <ItemThumbnail imageKey={item.thumbnail} alt={item.name} />
              </div>
              <div className="border-t border-line px-2.5 py-1.5">
                <p className="truncate text-xs font-bold text-ink">{item.brand ?? ' '}</p>
                <p className="mt-0.5 truncate text-xs text-ink-muted">{item.name}</p>
              </div>
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}
