import { useState } from 'react';
import { navigate } from '@/app/router';
import { COLOR_PALETTE, findPaletteColor } from '@/shared/lib/color';
import type { Category, Status } from '@/shared/types/item';
import { Button } from '@/shared/ui/Button';
import { Chip } from '@/shared/ui/Chip';
import { PageHeader } from '@/shared/ui/PageHeader';
import { INPUT_CLASS } from '@/shared/ui/styles';
import { CATEGORY_OPTIONS, STATUS_OPTIONS } from './itemLabels';
import { useItemStore } from './itemStore';
import { ItemThumbnail } from './ItemThumbnail';

export function ItemListPage() {
  const items = useItemStore((state) => state.items);
  const status = useItemStore((state) => state.status);
  const errorMessage = useItemStore((state) => state.errorMessage);

  const [statusFilter, setStatusFilter] = useState<Status>('owned');
  const [categoryFilter, setCategoryFilter] = useState<Category | 'all'>('all');
  const [colorFilter, setColorFilter] = useState<string>('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');

  const inStatus = items.filter((item) => item.status === statusFilter);
  const brands = [
    ...new Set(inStatus.map((item) => item.brand).filter((brand): brand is string => !!brand)),
  ].sort();
  const colorsInUse = COLOR_PALETTE.filter((color) =>
    inStatus.some((item) => item.colorPrimary === color.id),
  );
  const visible = inStatus.filter(
    (item) =>
      (categoryFilter === 'all' || item.category === categoryFilter) &&
      (colorFilter === 'all' || item.colorPrimary === colorFilter) &&
      (brandFilter === 'all' || item.brand === brandFilter),
  );

  const addButton = (
    <Button variant="primary" size="sm" onClick={() => navigate({ name: 'itemNew' })}>
      + 등록
    </Button>
  );

  return (
    <div className="pb-24">
      <PageHeader title="옷장" action={addButton} />

      <div className="space-y-3 p-4">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface p-1">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setStatusFilter(option.value)}
              className={`h-9 rounded-lg text-sm transition ${
                statusFilter === option.value ? 'bg-raised font-medium text-ink' : 'text-ink-muted'
              }`}
            >
              {option.label} {items.filter((item) => item.status === option.value).length}
            </button>
          ))}
        </div>

        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <Chip isSelected={categoryFilter === 'all'} onClick={() => setCategoryFilter('all')}>
            전체
          </Chip>
          {CATEGORY_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              isSelected={categoryFilter === option.value}
              onClick={() => setCategoryFilter(option.value)}
            >
              {option.label}
            </Chip>
          ))}
        </div>

        {(colorsInUse.length > 1 || brands.length > 1) && (
          <div className="flex gap-2">
            <select
              aria-label="색상 필터"
              className={`${INPUT_CLASS} h-10 text-sm`}
              value={colorFilter}
              onChange={(event) => setColorFilter(event.target.value)}
            >
              <option value="all">모든 색상</option>
              {colorsInUse.map((color) => (
                <option key={color.id} value={color.id}>
                  {color.label}
                </option>
              ))}
            </select>
            <select
              aria-label="브랜드 필터"
              className={`${INPUT_CLASS} h-10 text-sm`}
              value={brandFilter}
              onChange={(event) => setBrandFilter(event.target.value)}
            >
              <option value="all">모든 브랜드</option>
              {brands.map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
            </select>
          </div>
        )}

        {status === 'error' && <p className="text-sm text-danger">{errorMessage}</p>}

        {status === 'ready' && items.length === 0 && (
          <div className="space-y-3 rounded-2xl border border-dashed border-line p-8 text-center">
            <p className="font-medium">옷장이 비어 있어요</p>
            <p className="text-sm text-ink-muted">첫 번째 옷을 사진으로 등록해보세요.</p>
            <Button variant="primary" onClick={() => navigate({ name: 'itemNew' })}>
              옷 등록하기
            </Button>
          </div>
        )}

        {status === 'ready' && items.length > 0 && visible.length === 0 && (
          <p className="py-8 text-center text-sm text-ink-muted">조건에 맞는 옷이 없어요.</p>
        )}

        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {visible.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => navigate({ name: 'itemDetail', id: item.id })}
                className="block w-full text-left"
              >
                <div className="aspect-square overflow-hidden rounded-xl bg-surface p-2">
                  <ItemThumbnail imageKey={item.thumbnail} alt={item.name} />
                </div>
                <p className="mt-1 truncate text-xs text-ink">{item.name}</p>
                <p className="flex items-center gap-1 truncate text-xs text-ink-subtle">
                  <span
                    className="inline-block h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: findPaletteColor(item.colorPrimary)?.hex }}
                  />
                  {item.brand ?? findPaletteColor(item.colorPrimary)?.label}
                </p>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
