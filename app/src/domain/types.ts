/**
 * Domain model. Everything the app stores or passes around has a precise type,
 * and the things that are easy to mix up (dates, periods, ids) are branded so the
 * compiler refuses to mix them.
 */

export const FREQUENCIES = ["daily", "weekly", "biweekly", "monthly"] as const;
export type Frequency = (typeof FREQUENCIES)[number];

/** A calendar day as "YYYY-MM-DD". Compares correctly as a plain string. */
export type DateKey = `${number}-${number}-${number}`;

declare const frequencyBrand: unique symbol;
/**
 * The first day of a period: the day itself (daily), the Monday (weekly),
 * the first day of a 14-day block (biweekly) or the 1st of the month (monthly).
 * Branded with its frequency, so a weekly start can't be passed where a monthly one is expected.
 */
export type PeriodStart<F extends Frequency = Frequency> = DateKey & { readonly [frequencyBrand]: F };

declare const habitIdBrand: unique symbol;
export type HabitId = string & { readonly [habitIdBrand]: "HabitId" };

/** One checkmark: which habit, in which period. */
export type CheckKey = `${string}|${DateKey}`;

export interface DateRange {
  readonly start: DateKey;
  readonly end: DateKey;
}

export interface Habit {
  readonly id: HabitId;
  readonly name: string;
  readonly frequency: Frequency;
  /** First day this habit counts. Earlier periods are never held against it. */
  readonly createdAt: DateKey;
  /** Set when removed. History is kept, and later periods stop counting it. */
  readonly archivedAt: DateKey | null;
}

export interface AppState {
  readonly version: 1;
  readonly range: DateRange;
  readonly habits: readonly Habit[];
  /** Only completed checks are stored. Presence means done. */
  readonly checks: Readonly<Record<CheckKey, true>>;
}

export interface Progress {
  readonly done: number;
  readonly total: number;
}

export type Action =
  | { readonly type: "toggle"; readonly habitId: HabitId; readonly period: PeriodStart; readonly today: DateKey }
  | {
      readonly type: "addHabit";
      readonly id: HabitId;
      readonly name: string;
      readonly frequency: Frequency;
      readonly today: DateKey;
    }
  | { readonly type: "archiveHabit"; readonly habitId: HabitId; readonly today: DateKey }
  | { readonly type: "setRange"; readonly range: DateRange }
  | { readonly type: "replaceState"; readonly state: AppState };
