import type { Action, AppState, DateRange, Habit, Todo } from "./types";
import { MAX_GRACE_PER_MONTH, MAX_AFFIRMATION_LENGTH, MAX_HABIT_NAME_LENGTH, MAX_RANGE_DAYS, MAX_TODO_LENGTH } from "./config";
import { clampDate, diffDays, isDateKey, periodStartOf } from "./periods";
import { checkKey, habitsFor, progressIn, isComplete } from "./select";

export function isValidRange(range: DateRange): boolean {
  return isDateKey(range.start) && isDateKey(range.end) && range.start <= range.end && diffDays(range.start, range.end) < MAX_RANGE_DAYS;
}

const tidy = (text: string, max: number): string => text.trim().replace(/\s+/g, " ").slice(0, max);
export const cleanName = (name: string): string => tidy(name, MAX_HABIT_NAME_LENGTH);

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

    case "restoreHabit": {
      const target = state.habits.find((h) => h.id === action.habitId);
      if (!target || target.archivedAt === null) return state;
      return { ...state, habits: state.habits.map((h) => (h.id === action.habitId ? { ...h, archivedAt: null } : h)) };
    }

    case "restoreTodo":
      return state.todos.some((t) => t.id === action.todo.id) ? state : { ...state, todos: [...state.todos, action.todo] };

    case "setAll": {
      if (periodStartOf(action.frequency, action.period, state.range) !== action.period) return state;
      if (action.period > action.today) return state;
      const habits = habitsFor(state, action.frequency, action.period);
      if (habits.length === 0) return state;
      const checks: Record<string, true> = { ...state.checks };
      for (const habit of habits) {
        const key = checkKey(habit.id, action.period);
        if (action.done) checks[key] = true;
        else delete checks[key];
      }
      return { ...state, checks: checks as AppState["checks"] };
    }

    case "useGrace": {
      const { date, today } = action;
      if (date > today || date < state.range.start || date > state.range.end) return state;
      if (state.grace.includes(date)) return state;
      if (isComplete(progressIn(state, "daily", periodStartOf("daily", date, state.range)))) return state; // nothing to forgive
      const month = date.slice(0, 7);
      if (state.grace.filter((g) => g.slice(0, 7) === month).length >= MAX_GRACE_PER_MONTH) return state;
      return { ...state, grace: [...state.grace, date].sort() };
    }

    case "removeGrace":
      return state.grace.includes(action.date) ? { ...state, grace: state.grace.filter((g) => g !== action.date) } : state;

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

    case "addTodo": {
      const text = tidy(action.text, MAX_TODO_LENGTH);
      if (text === "" || state.todos.some((t) => t.id === action.id)) return state;
      const todo: Todo = { id: action.id, text, due: action.due, createdAt: action.today, doneAt: null };
      return { ...state, todos: [...state.todos, todo] };
    }

    case "toggleTodo": {
      if (!state.todos.some((t) => t.id === action.todoId)) return state;
      return {
        ...state,
        todos: state.todos.map((t) => (t.id === action.todoId ? { ...t, doneAt: t.doneAt === null ? action.today : null } : t)),
      };
    }

    case "deleteTodo":
      return state.todos.some((t) => t.id === action.todoId)
        ? { ...state, todos: state.todos.filter((t) => t.id !== action.todoId) }
        : state;

    case "addAffirmation": {
      const text = tidy(action.text, MAX_AFFIRMATION_LENGTH);
      if (text === "" || state.affirmations.some((a) => a.toLowerCase() === text.toLowerCase())) return state;
      return { ...state, affirmations: [...state.affirmations, text] };
    }

    case "removeAffirmation":
      return state.affirmations.includes(action.text)
        ? { ...state, affirmations: state.affirmations.filter((a) => a !== action.text) }
        : state;

    case "setRange":
      return isValidRange(action.range) ? { ...state, range: action.range } : state;

    case "replaceState":
      return action.state;
  }
}
