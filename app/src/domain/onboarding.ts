import type { AppState, DateKey, Frequency, Habit, HabitId } from "./types";
import { clampDate } from "./periods";
import { cleanName } from "./reducer";
import { STARTER_HABITS, starterId, type HabitSeed } from "./habits";

/** What the person picked on the first-run screen. */
export interface PickedHabit {
  readonly name: string;
  readonly frequency: Frequency;
}

const sameHabit = (a: PickedHabit, b: PickedHabit): boolean => a.frequency === b.frequency && a.name.toLowerCase() === b.name.toLowerCase();

/**
 * Turns the first-run choices into a real state. Starter habits keep their usual ids (so a sheet or
 * export from before still lines up), custom ones get new ids, duplicates and blanks are dropped, and
 * everything counts from today, never retroactively. If you start before the year does, the range
 * starts today too, so there's a real "today" to tick instead of a locked future date.
 */
export function buildOnboardedState(base: AppState, picked: readonly PickedHabit[], today: DateKey, newId: () => HabitId): AppState {
  const range = today < base.range.start ? { start: today, end: base.range.end } : base.range;
  const createdAt = clampDate(today, range);
  const habits: Habit[] = [];
  for (const choice of picked) {
    const name = cleanName(choice.name);
    if (name === "") continue;
    const candidate: PickedHabit = { name, frequency: choice.frequency };
    if (habits.some((h) => sameHabit(h, candidate))) continue;
    const starter: HabitSeed | undefined = STARTER_HABITS.find((seed) => sameHabit(seed, candidate));
    habits.push({ id: starter ? starterId(starter) : newId(), name: starter?.name ?? name, frequency: choice.frequency, createdAt, archivedAt: null });
  }
  return { ...base, range, habits };
}
