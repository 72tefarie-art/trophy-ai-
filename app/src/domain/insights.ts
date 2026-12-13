import type { AppState, DateKey, Habit } from "./types";
import { dayOfWeek, diffDays, listPeriods, periodStartOf } from "./periods";
import { habitsFor, isChecked, isComplete, percent, progressIn } from "./select";
import { computeStats, dailyStreaks, type HabitStats } from "./stats";

/** Streak lengths worth a celebration. */
export const MILESTONES = [3, 7, 14, 30, 60, 100, 200, 365] as const;

/** The biggest milestone a streak has reached, or 0. */
export const milestoneFor = (streak: number): number => [...MILESTONES].reverse().find((m) => streak >= m) ?? 0;

/** Tiny start: the first daily habit still to do today, so "just do one" is a single tap. */
export function nextUp(state: AppState, today: DateKey): Habit | null {
  const day = periodStartOf("daily", today, state.range);
  return habitsFor(state, "daily", day).find((h) => !isChecked(state, h.id, day)) ?? null;
}

/** The most recent day anything was ticked or finished, up to today. */
export function lastActiveDay(state: AppState, today: DateKey): DateKey | null {
  let last: DateKey | null = null;
  const consider = (date: string | null) => {
    if (date !== null && date <= today && (last === null || date > last)) last = date as DateKey;
  };
  for (const key of Object.keys(state.checks)) consider(key.slice(key.lastIndexOf("|") + 1));
  for (const todo of state.todos) consider(todo.doneAt);
  return last;
}

/** Whole days since the last activity, or null if there has never been any. */
export function daysInactive(state: AppState, today: DateKey): number | null {
  const last = lastActiveDay(state, today);
  return last === null ? null : diffDays(last, today);
}

export interface StreakRisk {
  readonly streak: number;
  readonly left: number;
}

/** In the evening, with a streak running and today unfinished (and no grace day set): the streak is at risk. */
export function streakAtRisk(state: AppState, today: DateKey, hour: number, eveningFrom = 17): StreakRisk | null {
  if (hour < eveningFrom || state.grace.includes(today)) return null;
  const progress = progressIn(state, "daily", periodStartOf("daily", today, state.range));
  if (progress.total === 0 || isComplete(progress)) return null;
  const { current } = dailyStreaks(state, today);
  return current > 0 ? { streak: current, left: progress.total - progress.done } : null;
}

export interface WeekdayRate {
  readonly label: string;
  readonly percent: number | null;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** Share of daily habits done on each weekday (Monday first), over days that have already happened. */
export function weekdayRates(state: AppState, today: DateKey): WeekdayRate[] {
  const totals = WEEKDAYS.map(() => ({ done: 0, total: 0 }));
  for (const day of listPeriods("daily", state.range)) {
    if (day > today) continue;
    const slot = totals[(dayOfWeek(day) + 6) % 7]!;
    const progress = progressIn(state, "daily", day);
    slot.done += progress.done;
    slot.total += progress.total;
  }
  return WEEKDAYS.map((label, i) => ({ label, percent: percent(totals[i]!) }));
}

/** The habit you complete least: only with enough history (5+ chances) and only if it's actually lagging (under 90%). */
export function hardestHabit(state: AppState, today: DateKey): HabitStats | null {
  const candidates = computeStats(state, today).habits.filter((h) => h.habit.archivedAt === null && h.soFar.total >= 5 && h.percent !== null && h.percent < 90);
  candidates.sort((a, b) => (a.percent ?? 0) - (b.percent ?? 0) || a.habit.name.localeCompare(b.habit.name));
  return candidates[0] ?? null;
}

export const shareText = (streak: number, rank: string, level: number): string =>
  `🔥 ${streak}-day streak on Trophy Glow! Level ${level}, ${rank} 💖 https://72tefarie-art.github.io/trophy-ai-/`;
