import type { AppState, CheckKey, DateKey, Frequency, Habit, HabitId, PeriodStart, Progress } from "./types";
import { listPeriods, periodEnd } from "./periods";

export const checkKey = (habitId: HabitId, period: PeriodStart): CheckKey => `${habitId}|${period}` as CheckKey;

export const isChecked = (state: AppState, habitId: HabitId, period: PeriodStart): boolean =>
  state.checks[checkKey(habitId, period)] === true;

/** A habit counts in a period if it existed by the period's end and wasn't archived before the period began. */
export function isActiveIn(habit: Habit, period: PeriodStart): boolean {
  return (
    habit.createdAt <= periodEnd(habit.frequency, period) && (habit.archivedAt === null || habit.archivedAt > period)
  );
}

export const habitsFor = (state: AppState, frequency: Frequency, period: PeriodStart): Habit[] =>
  state.habits.filter((habit) => habit.frequency === frequency && isActiveIn(habit, period));

export function progressIn(state: AppState, frequency: Frequency, period: PeriodStart): Progress {
  const habits = habitsFor(state, frequency, period);
  return { done: habits.filter((habit) => isChecked(state, habit.id, period)).length, total: habits.length };
}

export const addProgress = (a: Progress, b: Progress): Progress => ({ done: a.done + b.done, total: a.total + b.total });
export const EMPTY_PROGRESS: Progress = { done: 0, total: 0 };

/** 0..1, or null when there is nothing to measure. */
export const ratio = ({ done, total }: Progress): number | null => (total === 0 ? null : done / total);
export const percent = (progress: Progress): number | null => {
  const r = ratio(progress);
  return r === null ? null : Math.round(r * 100);
};

export const isComplete = ({ done, total }: Progress): boolean => total > 0 && done === total;

/** Progress for one frequency across the whole range, optionally only periods that have started by `through`. */
export function progressFor(state: AppState, frequency: Frequency, through?: DateKey): Progress {
  return listPeriods(frequency, state.range)
    .filter((period) => through === undefined || period <= through)
    .reduce((sum, period) => addProgress(sum, progressIn(state, frequency, period)), EMPTY_PROGRESS);
}
