import type { AppState, DateKey, Frequency, Habit, PeriodStart, Progress } from "./types";
import { FREQUENCIES } from "./types";
import { addDays, listPeriods, minDate } from "./periods";
import { addProgress, EMPTY_PROGRESS, isChecked, isActiveIn, isComplete, percent, progressFor, progressIn } from "./select";

export interface FrequencyStats {
  readonly frequency: Frequency;
  readonly total: Progress; // whole range
  readonly soFar: Progress; // periods that have started by today
}

export interface HabitStats {
  readonly habit: Habit;
  readonly soFar: Progress;
  readonly percent: number | null;
}

export interface Streaks {
  readonly current: number;
  readonly best: number;
}

export interface HeatDay {
  readonly date: PeriodStart<"daily">;
  readonly percent: number | null;
  readonly future: boolean;
}

export interface Stats {
  readonly byFrequency: readonly FrequencyStats[];
  readonly overall: Progress;
  readonly overallSoFar: Progress;
  readonly habits: readonly HabitStats[];
  readonly streaks: Streaks;
  readonly heatmap: readonly HeatDay[];
}

/**
 * Daily streak: consecutive fully completed days. A grace day is skipped: it doesn't add to the
 * streak and it doesn't break it. Today doesn't break the streak until it's over.
 */
export function dailyStreaks(state: AppState, today: DateKey): Streaks {
  const days = listPeriods("daily", state.range).filter((day) => day <= today);
  const grace = new Set<DateKey>(state.grace);
  let best = 0;
  let run = 0;
  const completed = new Map<DateKey, boolean>();
  for (const day of days) {
    const done = isComplete(progressIn(state, "daily", day));
    completed.set(day, done);
    if (done) run += 1;
    else if (!grace.has(day)) run = 0;
    best = Math.max(best, run);
  }
  // Walk back from today (or yesterday, if today isn't finished yet), stepping over grace days.
  let cursor: DateKey = minDate(today, state.range.end);
  if (completed.get(cursor) !== true) cursor = addDays(cursor, -1);
  let current = 0;
  while (cursor >= state.range.start) {
    if (completed.get(cursor) === true) current += 1;
    else if (!grace.has(cursor)) break;
    cursor = addDays(cursor, -1);
  }
  return { current, best };
}

export function computeStats(state: AppState, today: DateKey): Stats {
  const byFrequency = FREQUENCIES.map(
    (frequency): FrequencyStats => ({
      frequency,
      total: progressFor(state, frequency),
      soFar: progressFor(state, frequency, today),
    }),
  );

  const habits = state.habits
    .filter((habit) => habit.archivedAt === null || listPeriods(habit.frequency, state.range).some((p) => isActiveIn(habit, p)))
    .map((habit): HabitStats => {
      const soFar = listPeriods(habit.frequency, state.range)
        .filter((period) => period <= today && isActiveIn(habit, period))
        .reduce<Progress>(
          (sum, period) => addProgress(sum, { done: isChecked(state, habit.id, period) ? 1 : 0, total: 1 }),
          EMPTY_PROGRESS,
        );
      return { habit, soFar, percent: percent(soFar) };
    });

  const heatmap = listPeriods("daily", state.range).map(
    (date): HeatDay => ({ date, percent: percent(progressIn(state, "daily", date)), future: date > today }),
  );

  return {
    byFrequency,
    overall: byFrequency.reduce((sum, f) => addProgress(sum, f.total), EMPTY_PROGRESS),
    overallSoFar: byFrequency.reduce((sum, f) => addProgress(sum, f.soFar), EMPTY_PROGRESS),
    habits,
    streaks: dailyStreaks(state, today),
    heatmap,
  };
}
