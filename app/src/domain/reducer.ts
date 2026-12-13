import type { Action, AppState, DateRange, Habit } from "./types";
import { MAX_HABIT_NAME_LENGTH, MAX_RANGE_DAYS } from "./config";
import { clampDate, diffDays, isDateKey, periodStartOf } from "./periods";
import { checkKey } from "./select";

export function isValidRange(range: DateRange): boolean {
  return isDateKey(range.start) && isDateKey(range.end) && range.start <= range.end && diffDays(range.start, range.end) < MAX_RANGE_DAYS;
}

export const cleanName = (name: string): string => name.trim().replace(/\s+/g, " ").slice(0, MAX_HABIT_NAME_LENGTH);

/**
 * Pure state transitions. Invalid actions return the same state object, so React skips the re-render
 * and the UI can never reach an impossible state.
 */
export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "toggle": {
      const habit = state.habits.find((h) => h.id === action.habitId);
      if (!habit) return state;
      // The key must be the real start of a period for this habit's frequency.
      if (periodStartOf(habit.frequency, action.period, state.range) !== action.period) return state;
      if (action.period > action.today) return state; // no ticking the future
      const key = checkKey(habit.id, action.period);
      if (state.checks[key] === true) {
        const { [key]: _removed, ...rest } = state.checks;
        return { ...state, checks: rest };
      }
      return { ...state, checks: { ...state.checks, [key]: true } };
    }

    case "addHabit": {
      const name = cleanName(action.name);
      if (name === "") return state;
      const duplicate = state.habits.some(
        (h) => h.archivedAt === null && h.frequency === action.frequency && h.name.toLowerCase() === name.toLowerCase(),
      );
      if (duplicate || state.habits.some((h) => h.id === action.id)) return state;
      // A habit added mid-range only counts from today on, never retroactively.
      const createdAt = action.today < state.range.start ? state.range.start : action.today;
      const habit: Habit = { id: action.id, name, frequency: action.frequency, createdAt, archivedAt: null };
      return { ...state, habits: [...state.habits, habit] };
    }

    case "archiveHabit": {
      const target = state.habits.find((h) => h.id === action.habitId);
      if (!target || target.archivedAt !== null) return state;
      // Effective from the start of the habit's current period, so it disappears right away
      // while every earlier period keeps counting it.
      const archivedAt = periodStartOf(target.frequency, clampDate(action.today, state.range), state.range);
      return { ...state, habits: state.habits.map((h) => (h.id === action.habitId ? { ...h, archivedAt } : h)) };
    }

    case "setRange":
      return isValidRange(action.range) ? { ...state, range: action.range } : state;

    case "replaceState":
      return action.state;
  }
}
