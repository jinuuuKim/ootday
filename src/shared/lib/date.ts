/**
 * 날짜 유틸. 날짜는 'YYYY-MM-DD'(ISO date) 문자열로 다룬다 — 기기 시간대 기준의 "그날".
 * toISOString()은 UTC라 한국 시간 새벽에 전날로 바뀌므로 쓰지 않는다.
 * 주는 월요일에 시작한다.
 */

export type IsoDate = string;

const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'] as const;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function toIsoDate(date: Date): IsoDate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return false;
  return toIsoDate(fromIsoDate(value)) === value;
}

/** 로컬 자정의 Date. 형식이 틀리면 오늘 */
export function fromIsoDate(value: IsoDate): Date {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return startOfDay(new Date());
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function today(): IsoDate {
  return toIsoDate(new Date());
}

export function addDays(value: IsoDate, days: number): IsoDate {
  const date = fromIsoDate(value);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

/** 그 날짜가 속한 주의 월요일 */
export function startOfWeek(value: IsoDate): IsoDate {
  const date = fromIsoDate(value);
  const offset = (date.getDay() + 6) % 7; // 월=0 … 일=6
  return addDays(value, -offset);
}

export function weekDays(weekStart: IsoDate): IsoDate[] {
  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
}

/** 'YYYY-MM' */
export type IsoMonth = string;

const ISO_MONTH_PATTERN = /^(\d{4})-(\d{2})$/;

export function isIsoMonth(value: string): boolean {
  const match = ISO_MONTH_PATTERN.exec(value);
  return !!match && Number(match[2]) >= 1 && Number(match[2]) <= 12;
}

export function monthOf(value: IsoDate): IsoMonth {
  return value.slice(0, 7);
}

export function addMonths(month: IsoMonth, months: number): IsoMonth {
  const [year = 0, monthNumber = 1] = month.split('-').map(Number);
  const date = new Date(year, monthNumber - 1 + months, 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

/** 월 달력에 그릴 주들. 각 주는 월요일부터 7일, 앞뒤 달 날짜를 포함한다 */
export function monthWeeks(month: IsoMonth): IsoDate[][] {
  const weeks: IsoDate[][] = [];
  // 첫 주는 1일을 포함하므로 항상 들어간다. 그 달 날짜가 하나도 없는 주에서 멈춘다
  for (let weekStart = startOfWeek(`${month}-01`); ; weekStart = addDays(weekStart, 7)) {
    const days = weekDays(weekStart);
    if (!days.some((day) => monthOf(day) === month)) return weeks;
    weeks.push(days);
  }
}

export function weekdayLabel(value: IsoDate): string {
  return WEEKDAY_LABELS[fromIsoDate(value).getDay()] ?? '';
}

export function dayOfMonth(value: IsoDate): number {
  return fromIsoDate(value).getDate();
}

/** '12월 16일 (화)' */
export function formatDayLong(value: IsoDate): string {
  const date = fromIsoDate(value);
  return `${date.getMonth() + 1}월 ${date.getDate()}일 (${weekdayLabel(value)})`;
}

/** '12.16' */
export function formatDayShort(value: IsoDate): string {
  const date = fromIsoDate(value);
  return `${date.getMonth() + 1}.${date.getDate()}`;
}

/** '2026년 12월' */
export function formatMonth(month: IsoMonth): string {
  const [year, monthNumber] = month.split('-').map(Number);
  return `${year}년 ${monthNumber}월`;
}

/**
 * '12월 3주차'. 주의 목요일이 속한 달을 기준으로 센다 (ISO 주차와 같은 방식이라
 * 월말·월초에 걸친 주가 두 달에 동시에 속하지 않는다)
 */
export function formatWeekOfMonth(weekStart: IsoDate): string {
  const thursday = fromIsoDate(addDays(weekStart, 3));
  const firstOfMonth = new Date(thursday.getFullYear(), thursday.getMonth(), 1);
  const firstThursdayOffset = (4 - firstOfMonth.getDay() + 7) % 7;
  const weekNumber = Math.floor((thursday.getDate() - 1 - firstThursdayOffset) / 7) + 1;
  return `${thursday.getMonth() + 1}월 ${weekNumber}주차`;
}
