import { useEffect, useState } from 'react';
import { goBack, navigate } from '@/app/router';
import { CATEGORY_OPTIONS } from '@/features/items/itemLabels';
import { useItemStore } from '@/features/items/itemStore';
import { ItemThumbnail } from '@/features/items/ItemThumbnail';
import { formatDayLong } from '@/shared/lib/date';
import type { Category } from '@/shared/types/item';
import { Button } from '@/shared/ui/Button';
import { Chip } from '@/shared/ui/Chip';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { PageHeader } from '@/shared/ui/PageHeader';
import { INPUT_CLASS } from '@/shared/ui/styles';
import { useOutfitStore } from './outfitStore';
import { sortByCategory } from './useOutfitItems';

function OutfitEditor({ date }: { date: string }) {
  const items = useItemStore((state) => state.items);
  const existing = useOutfitStore((state) => state.byDate[date]);
  const save = useOutfitStore((state) => state.save);
  const removeByDate = useOutfitStore((state) => state.removeByDate);

  const [selectedIds, setSelectedIds] = useState<string[]>(() => existing?.itemIds ?? []);
  const [memo, setMemo] = useState(() => existing?.memo ?? '');
  const [categoryFilter, setCategoryFilter] = useState<Category | 'all'>('all');
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();

  // 고를 수 있는 건 보유 중인 옷. 예전에 담았다가 처분한 옷은 선택된 채로만 남는다
  const candidates = items.filter(
    (item) =>
      (item.status === 'owned' || selectedIds.includes(item.id)) &&
      (categoryFilter === 'all' || item.category === categoryFilter),
  );
  const selectedItems = sortByCategory(
    selectedIds
      .map((id) => items.find((item) => item.id === id))
      .filter((item) => item !== undefined),
  );

  const toggle = (id: string) =>
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((existingId) => existingId !== id) : [...current, id],
    );

  const backToDay = () => navigate({ name: 'lookbook', day: date }, { replace: true });

  const handleSave = async () => {
    setIsSaving(true);
    setErrorMessage(undefined);
    try {
      if (selectedIds.length === 0) {
        // 다 빼고 저장하면 그날 기록을 지운 것으로 본다
        if (existing) await removeByDate(date);
      } else {
        await save({ date, itemIds: selectedIds, memo: memo.trim() || undefined });
      }
      backToDay();
    } catch (error) {
      setErrorMessage(`저장하지 못했습니다. 다시 시도하세요. (${String(error)})`);
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsConfirmOpen(false);
    try {
      await removeByDate(date);
      backToDay();
    } catch (error) {
      setErrorMessage(`삭제하지 못했습니다. 다시 시도하세요. (${String(error)})`);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4 p-4 pb-32">
      <section className="glass space-y-3 rounded-3xl p-5">
        <h2 className="text-base font-bold tracking-tight">
          고른 옷{' '}
          <span className="text-sm font-medium text-ink-subtle">{selectedItems.length}</span>
        </h2>
        {selectedItems.length === 0 ? (
          // 고른 옷 줄과 같은 높이를 미리 잡아서, 첫 옷을 고를 때 아래 목록이 밀리지 않게 한다
          <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-line text-sm text-ink-muted">
            아래에서 이날 입은 옷을 골라주세요.
          </div>
        ) : (
          <ul className="-mx-5 flex h-28 scrollbar-none gap-2 overflow-x-auto px-5">
            {selectedItems.map((item) => (
              <li key={item.id} className="w-20 shrink-0">
                <button
                  type="button"
                  onClick={() => toggle(item.id)}
                  aria-label={`${item.name} 빼기`}
                  className="relative block aspect-3/4 w-full overflow-hidden rounded-xl border border-line bg-paper p-1 active:scale-95"
                >
                  <ItemThumbnail imageKey={item.thumbnail} alt={item.name} />
                  <span className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-ink/60 text-xs text-on-accent">
                    ×
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <textarea
          aria-label="메모"
          className={`${INPUT_CLASS} h-auto min-h-20 py-3`}
          placeholder="메모 (날씨, 장소, 느낌…)"
          value={memo}
          onChange={(event) => setMemo(event.target.value)}
        />
      </section>

      <div className="-mx-4 flex scrollbar-none gap-2 overflow-x-auto px-4 pb-1">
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

      {items.length === 0 ? (
        <div className="glass space-y-3 rounded-3xl p-8 text-center">
          <p className="text-sm text-ink-muted">옷장에 옷이 없어요. 먼저 옷을 등록해주세요.</p>
          <Button variant="primary" onClick={() => navigate({ name: 'itemNew' })}>
            옷 등록하기
          </Button>
        </div>
      ) : (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {candidates.map((item) => {
            const isSelected = selectedIds.includes(item.id);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => toggle(item.id)}
                  aria-pressed={isSelected}
                  className={`relative block aspect-3/4 w-full overflow-hidden rounded-2xl border bg-paper p-2 transition duration-200 active:scale-95 ${
                    isSelected ? 'border-accent ring-2 ring-accent/30' : 'border-line'
                  }`}
                >
                  <ItemThumbnail imageKey={item.thumbnail} alt={item.name} />
                  {isSelected && (
                    <span className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-accent text-xs font-bold text-on-accent">
                      ✓
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {errorMessage && <p className="text-sm text-danger">{errorMessage}</p>}

      {/* 옷 목록이 길어도 저장 버튼이 늘 보이게 아래에 띄운다 */}
      <div className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-md gap-2">
          {existing && (
            <Button variant="danger" onClick={() => setIsConfirmOpen(true)}>
              삭제
            </Button>
          )}
          <Button
            variant="primary"
            isFullWidth
            disabled={isSaving}
            onClick={() => void handleSave()}
          >
            {isSaving
              ? '저장 중…'
              : `저장${selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}`}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        title="이날 기록을 지울까요?"
        message="코디와 착용 기록이 지워집니다. 옷은 그대로 남아요."
        confirmLabel="삭제"
        isDestructive
        onCancel={() => setIsConfirmOpen(false)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}

export function OutfitEditPage({ date }: { date: string }) {
  const outfitStatus = useOutfitStore((state) => state.status);
  const loadOutfits = useOutfitStore((state) => state.load);
  const itemStatus = useItemStore((state) => state.status);
  const isReady = outfitStatus === 'ready' && itemStatus === 'ready';

  // 새로고침으로 바로 들어온 경우에도 기록을 읽는다
  useEffect(() => {
    if (outfitStatus === 'idle') void loadOutfits();
  }, [outfitStatus, loadOutfits]);

  return (
    <div>
      <PageHeader
        title={formatDayLong(date)}
        eyebrow="데일리룩"
        onBack={() => goBack({ name: 'lookbook', day: date })}
      />
      {/* 기존 기록으로 초기값을 잡아야 하므로 데이터가 다 온 뒤에 편집기를 띄운다 */}
      {isReady ? (
        <OutfitEditor date={date} />
      ) : (
        <p className="p-8 text-center text-sm text-ink-muted">불러오는 중…</p>
      )}
    </div>
  );
}
