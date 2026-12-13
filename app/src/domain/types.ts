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

/** Which routine a daily habit belongs to. */
export type DayPart = "morning" | "night";

export interface Habit {
  readonly id: HabitId;
  readonly name: string;
  readonly frequency: Frequency;
  /** First day this habit counts. Earlier periods are never held against it. */
  readonly createdAt: DateKey;
  /** Set when removed. History is kept, and later periods stop counting it. */
  readonly archivedAt: DateKey | null;
  /** Daily habits only: morning or night routine. Missing means the usual default (see partOf). */
  readonly part?: DayPart;
}

declare const todoIdBrand: unique symbol;
export type TodoId = string & { readonly [todoIdBrand]: "TodoId" };

/** A one-off task. Unlike a habit it happens once, so it never affects streaks or percentages. */
export interface Todo {
  readonly id: TodoId;
  readonly text: string;
  /** null = no deadline. */
  readonly due: DateKey | null;
  readonly createdAt: DateKey;
  /** The day it was finished, or null while still open. */
  readonly doneAt: DateKey | null;
}

export type AffirmationSlot = "morning" | "midday" | "night";

export interface AppState {
  readonly version: 3;
  readonly range: DateRange;
  readonly habits: readonly Habit[];
  readonly todos: readonly Todo[];
  /** Days where a missed routine is forgiven: they neither extend nor break the streak. */
  readonly grace: readonly DateKey[];
  /** The user's own affirmations. They join the built-in ones. */
  readonly affirmations: readonly string[];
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
      readonly part?: DayPart;
      readonly today: DateKey;
    }
  | { readonly type: "archiveHabit"; readonly habitId: HabitId; readonly today: DateKey }
  | { readonly type: "restoreHabit"; readonly habitId: HabitId }
  | { readonly type: "restoreTodo"; readonly todo: Todo }
  | { readonly type: "setAll"; readonly frequency: Frequency; readonly period: PeriodStart; readonly done: boolean; readonly today: DateKey }
  | { readonly type: "useGrace"; readonly date: DateKey; readonly today: DateKey }
  | { readonly type: "removeGrace"; readonly date: DateKey }
  | { readonly type: "addTodo"; readonly id: TodoId; readonly text: string; readonly due: DateKey | null; readonly today: DateKey }
  | { readonly type: "toggleTodo"; readonly todoId: TodoId; readonly today: DateKey }
  | { readonly type: "deleteTodo"; readonly todoId: TodoId }
  | { readonly type: "addAffirmation"; readonly text: string }
  | { readonly type: "removeAffirmation"; readonly text: string }
  | { readonly type: "setRange"; readonly range: DateRange }
  | { readonly type: "replaceState"; readonly state: AppState };
