import { useState } from 'react';
import { goBack, navigate } from '@/app/router';
import { COLOR_PALETTE } from '@/shared/lib/color';
import type { Category, Status } from '@/shared/types/item';
import { Button } from '@/shared/ui/Button';
import { Chip } from '@/shared/ui/Chip';
import { PageHeader } from '@/shared/ui/PageHeader';
import { CATEGORY_OPTIONS, SUBCATEGORY_OPTIONS } from './itemLabels';
import { useItemStore } from './itemStore';
import { ItemThumbnail } from './ItemThumbnail';

/** 색상·브랜드 필터: 내용 길이만큼만 차지하는 작은 알약 모양 */
const FILTER_SELECT_CLASS =
  'h-8 max-w-36 truncate rounded-full border border-line bg-surface/70 pr-7 pl-3 text-xs text-ink-muted focus:border-accent focus:outline-none';

/** 옷장 헤더의 "···" 메뉴. 가끔 쓰는 위시리스트·처분은 여기로 뺀다 (D-017) */
function ArchiveMenu({ counts }: { counts: Record<'wishlist' | 'disposed', number> }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        aria-label="더보기"
        aria-expanded={isOpen}
        className="glass flex h-9 w-9 items-center justify-center rounded-full text-ink-muted active:scale-95"
      >
        ···
      </button>
      {isOpen && (
        <>
          {/* 바깥을 누르면 닫힌다 */}
          <button
            type="button"
            aria-label="메뉴 닫기"
            className="fixed inset-0 z-30 cursor-default"
            onClick={() => setIsOpen(false)}
          />
          <ul className="absolute top-11 right-0 z-40 w-44 overflow-hidden rounded-2xl border border-line bg-raised p-1 shadow-lift">
            {(
              [
                { status: 'wishlist', label: '위시리스트' },
                { status: 'disposed', label: '처분한 옷' },
              ] as const
            ).map((entry) => (
              <li key={entry.status}>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'itemArchive', status: entry.status })}
                  className="flex h-11 w-full items-center justify-between rounded-xl px-3 text-sm active:bg-accent-soft"
                >
                  {entry.label}
                  <span className="text-xs text-ink-subtle">{counts[entry.status]}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

const ARCHIVE_TITLES: Record<Exclude<Status, 'owned'>, string> = {
  wishlist: '위시리스트',
  disposed: '처분한 옷',
};

/** status 없음 = 보유 중인 옷(옷장 탭). wishlist·disposed는 헤더 메뉴에서 들어오는 세부 화면 */
export function ItemListPage({ status: statusFilter = 'owned' }: { status?: Status }) {
  const items = useItemStore((state) => state.items);
  const loadStatus = useItemStore((state) => state.status);
  const errorMessage = useItemStore((state) => state.errorMessage);

  const [categoryFilter, setCategoryFilter] = useState<Category | 'all'>('all');
  const [subcategoryFilter, setSubcategoryFilter] = useState<string>('all');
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
      (subcategoryFilter === 'all' || item.subcategory === subcategoryFilter) &&
      (colorFilter === 'all' || item.colorPrimary === colorFilter) &&
      (brandFilter === 'all' || item.brand === brandFilter),
  );

  // "전체"로 접힐 때도 접히는 동안 직전 세부 칩이 보이도록 마지막 카테고리를 기억한다
  const [lastCategory, setLastCategory] = useState<Category>();
  const isSubcategoryOpen = categoryFilter !== 'all';

  const selectCategory = (category: Category | 'all') => {
    setCategoryFilter(category);
    setSubcategoryFilter('all');
    if (category !== 'all') setLastCategory(category);
  };

  const isArchive = statusFilter !== 'owned';
  const header = isArchive ? (
    <PageHeader
      title={ARCHIVE_TITLES[statusFilter]}
      onBack={() => goBack({ name: 'items' })}
      isWide
    />
  ) : (
    <PageHeader
      eyebrow="OOTDay"
      title="옷장"
      isWide
      action={
        <div className="flex items-center gap-2">
          <ArchiveMenu
            counts={{
              wishlist: items.filter((item) => item.status === 'wishlist').length,
              disposed: items.filter((item) => item.status === 'disposed').length,
            }}
          />
          <Button variant="primary" size="sm" onClick={() => navigate({ name: 'itemNew' })}>
            + 등록
          </Button>
        </div>
      }
    />
  );

  return (
    <div className="pb-24">
      {header}

      <div className="mx-auto max-w-md space-y-3 p-4 sm:max-w-3xl">
        {/* 카테고리 + 세부 종류. 세부 줄이 접혀 있을 때 빈 간격이 생기지 않게 한 묶음으로 둔다 */}
        <div>
          <div className="-mx-4 flex gap-2 scrollbar-none overflow-x-auto px-4 pb-1">
            <Chip isSelected={categoryFilter === 'all'} onClick={() => selectCategory('all')}>
              전체
            </Chip>
            {CATEGORY_OPTIONS.map((option) => (
              <Chip
                key={option.value}
                isSelected={categoryFilter === option.value}
                onClick={() => selectCategory(option.value)}
              >
                {option.label}
              </Chip>
            ))}
          </div>

          <div
            className="collapsible -mx-4"
            data-open={isSubcategoryOpen}
            aria-hidden={!isSubcategoryOpen}
          >
            <div className="min-h-0 overflow-hidden">
              <div className="flex gap-1.5 scrollbar-none overflow-x-auto px-4 pt-1.5 pb-1">
                {lastCategory && (
                  <>
                    <Chip
                      size="sm"
                      isSelected={subcategoryFilter === 'all'}
                      onClick={() => setSubcategoryFilter('all')}
                    >
                      전체
                    </Chip>
                    {SUBCATEGORY_OPTIONS[lastCategory].map((option) => (
                      <Chip
                        key={option.value}
                        size="sm"
                        isSelected={subcategoryFilter === option.value}
                        onClick={() => setSubcategoryFilter(option.value)}
                      >
                        {option.label}
                      </Chip>
                    ))}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {(colorsInUse.length > 1 || brands.length > 1) && (
          <div className="flex gap-2">
            <select
              aria-label="색상 필터"
              className={FILTER_SELECT_CLASS}
              value={colorFilter}
              onChange={(event) => setColorFilter(event.target.value)}
            >
              <option value="all">색상</option>
              {colorsInUse.map((color) => (
                <option key={color.id} value={color.id}>
                  {color.label}
                </option>
              ))}
            </select>
            <select
              aria-label="브랜드 필터"
              className={FILTER_SELECT_CLASS}
              value={brandFilter}
              onChange={(event) => setBrandFilter(event.target.value)}
            >
              <option value="all">브랜드</option>
              {brands.map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
            </select>
          </div>
        )}

        {loadStatus === 'error' && <p className="text-sm text-danger">{errorMessage}</p>}

        {loadStatus === 'ready' && isArchive && inStatus.length === 0 && (
          <p className="py-8 text-center text-sm text-ink-muted">
            {statusFilter === 'wishlist'
              ? '위시리스트가 비어 있어요. 옷 등록 때 상태를 "위시리스트"로 고르면 여기 모여요.'
              : '처분한 옷이 없어요.'}
          </p>
        )}

        {loadStatus === 'ready' && !isArchive && inStatus.length === 0 && (
          <div className="glass space-y-3 rounded-3xl p-8 text-center">
            <p className="font-medium">옷장이 비어 있어요</p>
            <p className="text-sm text-ink-muted">첫 번째 옷을 사진으로 등록해보세요.</p>
            <Button variant="primary" onClick={() => navigate({ name: 'itemNew' })}>
              옷 등록하기
            </Button>
          </div>
        )}

        {loadStatus === 'ready' && inStatus.length > 0 && visible.length === 0 && (
          <p className="py-8 text-center text-sm text-ink-muted">조건에 맞는 옷이 없어요.</p>
        )}

        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {visible.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => navigate({ name: 'itemDetail', id: item.id })}
                className="group block w-full text-left"
              >
                <div className="glass flex flex-col overflow-hidden rounded-2xl transition duration-200 group-active:scale-95">
                  {/* 썸네일과 같은 1:1. 옷이 칸마다 같은 기준으로 보인다 */}
                  <div className="aspect-square bg-paper p-1">
                    <ItemThumbnail imageKey={item.thumbnail} alt={item.name} />
                  </div>
                  <div className="border-t border-line px-3 py-2">
                    {/* 브랜드가 없어도 칸 높이를 유지해 카드끼리 이름 줄이 맞게 한다 */}
                    <p className="truncate text-xs font-bold text-ink">{item.brand ?? '\u00a0'}</p>
                    <p className="mt-1 truncate text-xs text-ink-muted">{item.name}</p>
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
