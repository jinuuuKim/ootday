import { useEffect } from 'react';
import { goBack, navigate } from '@/app/router';
import { addMonths, dayOfMonth, formatMonth, monthOf, monthWeeks, today } from '@/shared/lib/date';
import { OutfitCollage } from './OutfitCollage';
import { useOutfitStore } from './outfitStore';
import { useOutfitItems } from './useOutfitItems';

const WEEKDAY_HEADER = ['월', '화', '수', '목', '금', '토', '일'];

function MonthDay({ date, month, todayDate }: { date: string; month: string; todayDate: string }) {
  const outfit = useOutfitStore((state) => state.byDate[date]);
  const items = useOutfitItems(outfit?.itemIds);
  const isOtherMonth = monthOf(date) !== month;
  const isToday = date === todayDate;

  return (
    <div className={`flex flex-col items-center gap-1 ${isOtherMonth ? 'opacity-35' : ''}`}>
      <span
        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
          isToday ? 'bg-accent text-on-accent' : 'text-ink'
        }`}
      >
        {dayOfMonth(date)}
      </span>
      <div className="aspect-square w-full overflow-hidden rounded-md border border-line/70 bg-paper/50">
        {items.length > 0 && <OutfitCollage items={items} className="h-full w-full" />}
      </div>
    </div>
  );
}

export function LookbookMonthPage({ month: monthParam }: { month: string | undefined }) {
  const loadOutfits = useOutfitStore((state) => state.load);
  const byDate = useOutfitStore((state) => state.byDate);

  useEffect(() => {
    void loadOutfits();
  }, [loadOutfits]);

  const todayDate = today();
  const month = monthParam ?? monthOf(todayDate);
  const weeks = monthWeeks(month);
  const recordedDays = Object.keys(byDate).filter(
    (date) => monthOf(date) === month && date <= todayDate,
  ).length;

  const moveMonth = (months: number) =>
    navigate({ name: 'lookbookMonth', month: addMonths(month, months) }, { replace: true });

  // 주를 누르면 그 주의 주간 화면으로. 이번 달에 속한 날 중 오늘과 가까운 날을 고른다
  const openWeek = (days: string[]) => {
    const inMonth = days.filter((date) => monthOf(date) === month);
    const day = inMonth.includes(todayDate) ? todayDate : (inMonth[0] ?? days[0]);
    navigate({ name: 'lookbook', day });
  };

  return (
    <div className="pb-28">
      <header className="pt-safe sticky top-0 z-20 border-b border-line/60 bg-canvas/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-md items-center gap-2 px-3 sm:max-w-3xl">
          <button
            type="button"
            onClick={() => goBack({ name: 'lookbook' })}
            aria-label="뒤로"
            className="glass flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl text-ink-muted active:scale-95"
          >
            ‹
          </button>
          <div className="min-w-0 flex-1 px-1">
            <p className="text-gradient text-xs font-bold tracking-wide">월간 룩북</p>
            <h1 className="truncate text-xl font-bold tracking-tight">{formatMonth(month)}</h1>
          </div>
          <button
            type="button"
            onClick={() => moveMonth(-1)}
            aria-label="지난달"
            className="glass flex h-9 w-9 items-center justify-center rounded-full text-lg text-ink-muted active:scale-95"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => moveMonth(1)}
            aria-label="다음 달"
            className="glass flex h-9 w-9 items-center justify-center rounded-full text-lg text-ink-muted active:scale-95"
          >
            ›
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-md space-y-3 p-4 sm:max-w-3xl">
        <p className="text-sm text-ink-muted">
          이번 달 <span className="font-bold text-accent-ink">{recordedDays}일</span> 기록했어요
        </p>

        <div className="glass space-y-1 rounded-3xl p-2">
          <div className="grid grid-cols-7 gap-1 px-1 pb-1">
            {WEEKDAY_HEADER.map((label) => (
              <span key={label} className="text-center text-xs text-ink-subtle">
                {label}
              </span>
            ))}
          </div>
          {weeks.map((days) => (
            <button
              key={days[0]}
              type="button"
              onClick={() => openWeek(days)}
              aria-label={`${dayOfMonth(days[0] ?? '')}일이 있는 주 보기`}
              className="grid w-full grid-cols-7 gap-1 rounded-2xl p-1 transition duration-200 active:bg-accent-soft/70"
            >
              {days.map((date) => (
                <MonthDay key={date} date={date} month={month} todayDate={todayDate} />
              ))}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
