import type { AppState, DayPart, Frequency, Habit, HabitId, TodoId } from "./types";
import { DEFAULT_RANGE } from "./config";

export const asHabitId = (value: string): HabitId => value as HabitId;

const slug = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export interface HabitSeed {
  readonly name: string;
  readonly frequency: Frequency;
  readonly part?: DayPart;
}

/** Starter habits. Everything here can be changed or removed in the app. */
export const STARTER_HABITS: readonly HabitSeed[] = [
  { name: "Say today's affirmation", frequency: "daily" },
  { name: "Cleanse face", frequency: "daily" },
  { name: "Moisturizer", frequency: "daily" },
  { name: "SPF", frequency: "daily" },
  { name: "Hair routine", frequency: "daily" },
  { name: "Vitamins", frequency: "daily" },
  { name: "Night treatment", frequency: "daily", part: "night" },
  { name: "Wrap hair", frequency: "daily", part: "night" },
  { name: "Water + wind down", frequency: "daily", part: "night" },
  { name: "Deep condition", frequency: "weekly" },
  { name: "Exfoliate", frequency: "weekly" },
  { name: "Wash day", frequency: "weekly" },
  { name: "Lash and brow check", frequency: "biweekly" },
  { name: "Nails", frequency: "biweekly" },
  { name: "Facial", frequency: "monthly" },
  { name: "Trim or style appointment", frequency: "monthly" },
];

export const starterId = (seed: HabitSeed): HabitId => asHabitId(`${seed.frequency}-${slug(seed.name)}`);

const NIGHT_STARTER_IDS: ReadonlySet<string> = new Set(
  STARTER_HABITS.filter((seed) => seed.part === "night").map((seed) => starterId(seed)),
);

/** Morning or night routine. Habits saved before this existed fall back to the starter list. */
export const partOf = (habit: Habit): DayPart => habit.part ?? (NIGHT_STARTER_IDS.has(habit.id) ? "night" : "morning");

export function createDefaultState(): AppState {
  return {
    version: 3,
    range: DEFAULT_RANGE,
    habits: STARTER_HABITS.map(
      (seed): Habit => ({
        id: starterId(seed),
        name: seed.name,
        frequency: seed.frequency,
        createdAt: DEFAULT_RANGE.start,
        archivedAt: null,
        ...(seed.part ? { part: seed.part } : {}),
      }),
    ),
    grace: [],
    todos: [],
    affirmations: [],
    checks: {},
  };
}

export const asTodoId = (value: string): TodoId => value as TodoId;

const randomId = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;

export const newTodoId = (): TodoId => asTodoId(`todo-${randomId()}`);

export function newHabitId(): HabitId {
  const random = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
  return asHabitId(`custom-${random}`);
}
