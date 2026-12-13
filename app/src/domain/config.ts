import type { DateRange } from "./types";

export const STORAGE_KEY = "trophy-habits:v1";

/** Tracking window used until the user changes it on the Dashboard. */
export const DEFAULT_RANGE = {
  start: "2027-01-01",
  end: "2027-12-31",
} as const satisfies DateRange;

/** Longest window allowed, so a typo can't generate decades of periods. */
export const MAX_RANGE_DAYS = 1100;
export const MAX_HABIT_NAME_LENGTH = 60;
export const MAX_TODO_LENGTH = 140;
export const MAX_AFFIRMATION_LENGTH = 120;
/** Affirmations rotate from this fixed day, so changing the tracking range never reshuffles them. */
export const AFFIRMATION_EPOCH = "2027-01-01" as const;
/** Grace days allowed per calendar month. */
export const MAX_GRACE_PER_MONTH = 2;
