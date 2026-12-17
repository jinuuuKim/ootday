import { useEffect } from 'react';
import { InstallHint } from '@/app/InstallHint';
import { navigate } from '@/app/router';
import {
  addDays,
  dayOfMonth,
  formatDayLong,
  formatDayShort,
  formatWeekOfMonth,
  monthOf,
  startOfWeek,
  today,
  weekDays,
  weekdayLabel,
} from '@/shared/lib/date';
import { Button } from '@/shared/ui/Button';
import { PageHeader } from '@/shared/ui/PageHeader';
import { OutfitCollage } from './OutfitCollage';
import { useOutfitStore } from './outfitStore';
import { OutfitItemGrid } from './OutfitItemGrid';
import { useOutfitItems } from './useOutfitItems';

function DayCell({
  date,
  isSelected,
  isToday,
}: {
  date: string;
  isSelected: boolean;
  isToday: boolean;
}) {
  const outfit = useOutfitStore((state) => state.byDate[date]);
  const items = useOutfitItems(outfit?.itemIds);
  return (
    <button
      type="button"
      onClick={() => navigate({ name: 'lookbook', day: date }, { replace: true })}
      aria-pressed={isSelected}
      aria-label={formatDayLong(date)}
      className={`flex flex-col items-center gap-1.5 rounded-2xl border px-0.5 pt-2 pb-1 transition duration-200 ${
        isSelected ? 'glass-tint' : 'border-transparent active:bg-accent-soft/60'
      }`}
    >
      <span className={`text-xs ${isSelected ? 'text-accent-ink' : 'text-ink-subtle'}`}>
        {weekdayLabel(date)}
      </span>
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${
          isToday ? 'bg-accent text-on-accent' : isSelected ? 'text-accent-ink' : 'text-ink'
        }`}
      >
        {dayOfMonth(date)}
      </span>
      <div className="aspect-3/4 w-full overflow-hidden rounded-lg border border-line bg-paper/60">
        {items.length > 0 ? (
          <OutfitCollage items={items} className="h-full w-full" />
        ) : (
          <div className="flex h-full items-center justify-center text-ink-subtle/60">+</div>
        )}
      </div>
    </button>
  );
}

function SelectedDay({ date }: { date: string }) {
  const outfit = useOutfitStore((state) => state.byDate[date]);
  const items = useOutfitItems(outfit?.itemIds);
  const isFuture = date > today();
  const edit = () => navigate({ name: 'outfitEdit', date });

  return (
    <section className="glass space-y-4 rounded-3xl p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold tracking-tight">{formatDayLong(date)}</h2>
        {items.length > 0 && (
          <div className="flex gap-2">
            <Button size="sm" onClick={() => navigate({ name: 'outfitFitting', date })}>
              마네킹
            </Button>
            <Button size="sm" onClick={edit}>
              수정
            </Button>
          </div>
        )}
      </div>

      {items.length > 0 ? (
        <>
          <OutfitItemGrid items={items} />
          {outfit?.memo && (
            <p className="text-sm whitespace-pre-wrap text-ink-muted">{outfit.memo}</p>
          )}
        </>
      ) : (
        <div className="space-y-3 py-6 text-center">
          <p className="text-sm text-ink-muted">
            {isFuture ? '이날 입을 옷을 미리 골라둘 수 있어요.' : '이날 입은 옷을 기록해보세요.'}
          </p>
          <Button variant="primary" onClick={edit}>
            {isFuture ? '코디 계획하기' : '데일리룩 기록하기'}
          </Button>
        </div>
      )}
    </section>
  );
}

export function LookbookWeekPage({ day }: { day: string | undefined }) {
  const loadOutfits = useOutfitStore((state) => state.load);
  const status = useOutfitStore((state) => state.status);
  const errorMessage = useOutfitStore((state) => state.errorMessage);

  useEffect(() => {
    void loadOutfits();
  }, [loadOutfits]);

  const todayDate = today();
  const selected = day ?? todayDate;
  const weekStart = startOfWeek(selected);
  const days = weekDays(weekStart);
  const isThisWeek = weekStart === startOfWeek(todayDate);

  // 주를 넘기면 같은 요일을 선택한다
  const moveWeek = (weeks: number) =>
    navigate({ name: 'lookbook', day: addDays(selected, weeks * 7) }, { replace: true });

  const monthButton = (
    <Button size="sm" onClick={() => navigate({ name: 'lookbookMonth', month: monthOf(selected) })}>
      월간
    </Button>
  );

  return (
    <div className="pb-28">
      <PageHeader eyebrow="OOTDay" title="데일리룩" action={monthButton} isWide />

      <div className="mx-auto max-w-md space-y-4 p-4 sm:max-w-3xl">
        <InstallHint />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => moveWeek(-1)}
            aria-label="지난주"
            className="glass flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg text-ink-muted active:scale-95"
          >
            ‹
          </button>
          <div className="min-w-0 flex-1 text-center">
            <p className="text-sm font-bold">{formatWeekOfMonth(weekStart)}</p>
            <p className="text-xs text-ink-subtle">
              {formatDayShort(weekStart)} – {formatDayShort(addDays(weekStart, 6))}
            </p>
          </div>
          <button
            type="button"
            onClick={() => moveWeek(1)}
            aria-label="다음 주"
            className="glass flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg text-ink-muted active:scale-95"
          >
            ›
          </button>
        </div>
        {!isThisWeek && (
          <div className="-mt-2 flex justify-center">
            <button
              type="button"
              onClick={() => navigate({ name: 'lookbook' }, { replace: true })}
              className="text-xs font-semibold text-accent-strong"
            >
              오늘로
            </button>
          </div>
        )}

        <div className="glass grid grid-cols-7 gap-1 rounded-3xl p-1.5">
          {days.map((date) => (
            <DayCell
              key={date}
              date={date}
              isSelected={date === selected}
              isToday={date === todayDate}
            />
          ))}
        </div>

        {status === 'error' && <p className="text-sm text-danger">{errorMessage}</p>}

        <SelectedDay date={selected} />
      </div>
    </div>
  );
}
