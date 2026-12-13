import type { DateKey, DateRange, Frequency, PeriodStart } from "./types";

const MS_PER_DAY = 86_400_000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/* ---------- dates (all math in UTC so daylight saving can't shift a day) ---------- */

export function isDateKey(value: unknown): value is DateKey {
  if (typeof value !== "string") return false;
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function asDateKey(value: string): DateKey {
  if (!isDateKey(value)) throw new RangeError(`Not a valid date: ${value}`);
  return value;
}

const pad = (n: number, width = 2): string => String(n).padStart(width, "0");

function fromMs(ms: number): DateKey {
  const d = new Date(ms);
  return asDateKey(`${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`);
}

function toMs(key: DateKey): number {
  const [year, month, day] = key.split("-").map(Number) as [number, number, number];
  return Date.UTC(year, month - 1, day);
}

/** The user's current local calendar day. */
export function dateKeyFromLocal(date: Date): DateKey {
  return asDateKey(`${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`);
}

export const addDays = (key: DateKey, days: number): DateKey => fromMs(toMs(key) + days * MS_PER_DAY);
export const diffDays = (from: DateKey, to: DateKey): number => Math.round((toMs(to) - toMs(from)) / MS_PER_DAY);
export const dayOfWeek = (key: DateKey): number => new Date(toMs(key)).getUTCDay(); // 0 = Sunday

export const maxDate = (a: DateKey, b: DateKey): DateKey => (a >= b ? a : b);
export const minDate = (a: DateKey, b: DateKey): DateKey => (a <= b ? a : b);
export const clampDate = (key: DateKey, range: DateRange): DateKey => minDate(maxDate(key, range.start), range.end);

/** Monday of the week containing `key`. */
export const weekStart = (key: DateKey): DateKey => addDays(key, -((dayOfWeek(key) + 6) % 7));

function monthParts(key: DateKey): [number, number] {
  const [year, month] = key.split("-").map(Number) as [number, number, number];
  return [year, month];
}
export const monthStart = (key: DateKey): DateKey => {
  const [year, month] = monthParts(key);
  return asDateKey(`${pad(year, 4)}-${pad(month)}-01`);
};
const nextMonthStart = (key: DateKey): DateKey => {
  const [year, month] = monthParts(key);
  return fromMs(Date.UTC(year, month, 1)); // month is 1-based here, so this is the next month
};
const monthEnd = (key: DateKey): DateKey => addDays(nextMonthStart(key), -1);

/* ---------- periods: one table says how each frequency behaves ---------- */

interface PeriodRules {
  /** First day of the period containing `date`. `anchor` is the Monday that biweekly blocks count from. */
  readonly start: (date: DateKey, anchor: DateKey) => DateKey;
  readonly next: (start: DateKey) => DateKey;
  readonly end: (start: DateKey) => DateKey;
}

// Record<Frequency, …> means adding a frequency without describing it here fails to compile.
const RULES: Record<Frequency, PeriodRules> = {
  daily: { start: (date) => date, next: (start) => addDays(start, 1), end: (start) => start },
  weekly: { start: (date) => weekStart(date), next: (start) => addDays(start, 7), end: (start) => addDays(start, 6) },
  biweekly: {
    start: (date, anchor) => addDays(anchor, Math.floor(diffDays(anchor, date) / 14) * 14),
    next: (start) => addDays(start, 14),
    end: (start) => addDays(start, 13),
  },
  monthly: { start: monthStart, next: nextMonthStart, end: monthEnd },
};

// The one place a plain date becomes a branded period start.
const asPeriod = <F extends Frequency>(key: DateKey): PeriodStart<F> => key as PeriodStart<F>;

const anchorOf = (range: DateRange): DateKey => weekStart(range.start);

export function periodStartOf<F extends Frequency>(frequency: F, date: DateKey, range: DateRange): PeriodStart<F> {
  return asPeriod<F>(RULES[frequency].start(date, anchorOf(range)));
}

export const periodEnd = (frequency: Frequency, start: PeriodStart): DateKey => RULES[frequency].end(start);

export function nextPeriodStart<F extends Frequency>(frequency: F, start: PeriodStart<F>): PeriodStart<F> {
  return asPeriod<F>(RULES[frequency].next(start));
}

export function prevPeriodStart<F extends Frequency>(frequency: F, start: PeriodStart<F>, range: DateRange): PeriodStart<F> {
  return periodStartOf(frequency, addDays(start, -1), range);
}

/** Every period that touches the range, in order. */
export function listPeriods<F extends Frequency>(frequency: F, range: DateRange): PeriodStart<F>[] {
  const periods: PeriodStart<F>[] = [];
  for (let start = periodStartOf(frequency, range.start, range); start <= range.end; start = nextPeriodStart(frequency, start)) {
    periods.push(start);
  }
  return periods;
}

/* ---------- labels ---------- */

const format = (key: DateKey, options: Intl.DateTimeFormatOptions): string =>
  new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options }).format(new Date(toMs(key)));

export function periodLabel(frequency: Frequency, start: PeriodStart): string {
  switch (frequency) {
    case "daily":
      return format(start, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    case "weekly":
    case "biweekly": {
      const end = periodEnd(frequency, start);
      const short: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
      return `${format(start, short)} – ${format(end, short)}`;
    }
    case "monthly":
      return format(start, { month: "long", year: "numeric" });
  }
}

export const shortDate = (key: DateKey): string => format(key, { month: "short", day: "numeric", year: "numeric" });
