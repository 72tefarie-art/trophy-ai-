import type { AffirmationSlot, AppState, DateKey } from "./types";
import { BUILT_IN_AFFIRMATIONS } from "./affirmation-data";
import { AFFIRMATION_EPOCH } from "./config";
import { asDateKey, diffDays } from "./periods";

export const SLOTS = ["morning", "midday", "night"] as const satisfies readonly AffirmationSlot[];

/** Which part of the day it is: before 11 is morning, before 5 pm is midday, then night. */
export const slotForHour = (hour: number): AffirmationSlot => (hour < 11 ? "morning" : hour < 17 ? "midday" : "night");

const epoch = asDateKey(AFFIRMATION_EPOCH);
const mod = (n: number, m: number): number => ((n % m) + m) % m;

/** Built-in affirmations for a slot first, then the user's own. */
export const poolFor = (state: AppState, slot: AffirmationSlot): readonly string[] => [
  ...BUILT_IN_AFFIRMATIONS[slot],
  ...state.affirmations,
];

/**
 * One affirmation per day and slot. It steps through the pool one per day, so there are no
 * back-to-back repeats, and the three slots are offset so one day never says the same thing twice.
 */
export function affirmationFor(state: AppState, date: DateKey, slot: AffirmationSlot): string {
  const pool = poolFor(state, slot);
  const slotOffset = SLOTS.indexOf(slot) * 11;
  return pool[mod(diffDays(epoch, date) + slotOffset, pool.length)] ?? "";
}
