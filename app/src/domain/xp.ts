import type { AppState, DateKey, Frequency } from "./types";
import { listPeriods } from "./periods";
import { isActiveIn, isChecked, isComplete, progressIn } from "./select";
import { dailyStreaks } from "./stats";

/**
 * XP is worked out from what is ticked right now, never stored. So un-ticking and re-ticking can't
 * farm points, and the number always matches the checkmarks.
 */
export const XP_PER_CHECK: Record<Frequency, number> = { daily: 10, weekly: 20, biweekly: 30, monthly: 50 };
export const XP_FULL_DAY = 40;
export const XP_TODO = 10;
export const XP_PER_STREAK_WEEK = 100;

export function computeXp(state: AppState, today: DateKey): number {
  let xp = 0;
  for (const habit of state.habits) {
    for (const period of listPeriods(habit.frequency, state.range)) {
      if (period <= today && isActiveIn(habit, period) && isChecked(state, habit.id, period)) xp += XP_PER_CHECK[habit.frequency];
    }
  }
  for (const day of listPeriods("daily", state.range)) {
    if (day <= today && isComplete(progressIn(state, "daily", day))) xp += XP_FULL_DAY;
  }
  xp += state.todos.filter((t) => t.doneAt !== null).length * XP_TODO;
  xp += Math.floor(dailyStreaks(state, today).best / 7) * XP_PER_STREAK_WEEK;
  return xp;
}

/* ---------- levels and ranks ---------- */

/** XP needed to go from `level` to the next one. */
export const xpToNext = (level: number): number => 300 + (level - 1) * 150;

export interface LevelInfo {
  readonly level: number;
  readonly into: number;
  readonly need: number;
}

export function levelFor(xp: number): LevelInfo {
  let level = 1;
  let rest = Math.max(0, xp);
  while (rest >= xpToNext(level)) {
    rest -= xpToNext(level);
    level += 1;
  }
  return { level, into: rest, need: xpToNext(level) };
}

export const RANKS = [
  { name: "Baby Doll", icon: "🎀" },
  { name: "Glow Getter", icon: "🌸" },
  { name: "Sparkle Queen", icon: "✨" },
  { name: "Radiant Babe", icon: "💎" },
  { name: "Boss Babe", icon: "👑" },
  { name: "Trophy Queen", icon: "🏆" },
] as const;

/** A new rank at levels 5, 10, 15, 20 and 25. */
export const rankFor = (level: number): (typeof RANKS)[number] => RANKS[Math.min(Math.floor(level / 5), RANKS.length - 1)]!;
