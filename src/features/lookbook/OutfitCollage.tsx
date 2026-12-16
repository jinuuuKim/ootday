import { ItemThumbnail } from '@/features/items/ItemThumbnail';
import type { Item } from '@/shared/types/item';

/**
 * 코디 미리보기. 옷 수에 맞춰 칸을 나눈다 (최대 4벌).
 * 마네킹 합성 썸네일(M3)이 생기기 전까지 쓰는 임시 표현이다.
 * TODO(M3): Outfit.thumbnail(마네킹 피팅 렌더)이 있으면 그것을 보여주고, 없을 때만 콜라주
 */
export function OutfitCollage({ items, className = '' }: { items: Item[]; className?: string }) {
  const shown = items.slice(0, 4);
  if (shown.length === 0) return null;
  if (shown.length === 1) {
    const [item] = shown;
    return (
      <div className={`bg-paper p-1 ${className}`}>
        {item && <ItemThumbnail imageKey={item.thumbnail} alt={item.name} />}
      </div>
    );
  }
  // 2벌: 좌우 반씩, 3벌: 첫 벌이 왼쪽 세로 전체, 4벌: 2×2
  const layout = shown.length === 2 ? 'grid-cols-2 grid-rows-1' : 'grid-cols-2 grid-rows-2';
  return (
    <div className={`grid gap-px bg-line ${layout} ${className}`}>
      {shown.map((item, index) => (
        <div
          key={item.id}
          className={`min-h-0 bg-paper p-0.5 ${shown.length === 3 && index === 0 ? 'row-span-2' : ''}`}
        >
          <ItemThumbnail imageKey={item.thumbnail} alt={item.name} />
        </div>
      ))}
    </div>
  );
}
