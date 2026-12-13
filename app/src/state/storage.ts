import type { AppState, DateKey, Frequency, Habit, HabitId, Todo, TodoId } from "../domain/types";
import { FREQUENCIES } from "../domain/types";
import { isDateKey } from "../domain/periods";
import { isValidRange } from "../domain/reducer";
import { createDefaultState } from "../domain/habits";
import { STORAGE_KEY } from "../domain/config";

/* Anything read from localStorage or an imported file is `unknown` until these guards prove otherwise. */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isFrequency = (value: unknown): value is Frequency =>
  typeof value === "string" && (FREQUENCIES as readonly string[]).includes(value);

function parseHabit(value: unknown): Habit | null {
  if (!isRecord(value)) return null;
  const { id, name, frequency, createdAt, archivedAt, part } = value;
  if (typeof id !== "string" || id === "" || typeof name !== "string" || name === "") return null;
  if (!isFrequency(frequency) || !isDateKey(createdAt)) return null;
  if (archivedAt !== null && !isDateKey(archivedAt)) return null;
  return { id: id as HabitId, name, frequency, createdAt, archivedAt, ...(part === "morning" || part === "night" ? { part } : {}) };
}

function parseTodo(value: unknown): Todo | null {
  if (!isRecord(value)) return null;
  const { id, text, due, createdAt, doneAt } = value;
  if (typeof id !== "string" || id === "" || typeof text !== "string" || text === "") return null;
  if (!isDateKey(createdAt) || (due !== null && !isDateKey(due)) || (doneAt !== null && !isDateKey(doneAt))) return null;
  return { id: id as TodoId, text, due, createdAt, doneAt };
}

/** Reads the current format (version 3) and older saves: v1 had no to-dos or affirmations, v2 had no grace days. */
export function parseState(value: unknown): AppState | null {
  if (!isRecord(value)) return null;
  const version = value["version"];
  if (version !== 1 && version !== 2 && version !== 3) return null;
  const range = value["range"];
  if (!isRecord(range) || !isDateKey(range["start"]) || !isDateKey(range["end"])) return null;
  const parsedRange = { start: range["start"] as DateKey, end: range["end"] as DateKey };
  if (!isValidRange(parsedRange)) return null;

  const rawHabits = value["habits"];
  if (!Array.isArray(rawHabits)) return null;
  const habits: Habit[] = [];
  for (const raw of rawHabits) {
    const habit = parseHabit(raw);
    if (!habit) return null;
    habits.push(habit);
  }
  if (new Set(habits.map((h) => h.id)).size !== habits.length) return null;

  const rawTodos = version === 1 ? [] : value["todos"];
  if (!Array.isArray(rawTodos)) return null;
  const todos: Todo[] = [];
  for (const raw of rawTodos) {
    const todo = parseTodo(raw);
    if (!todo) return null;
    todos.push(todo);
  }
  if (new Set(todos.map((t) => t.id)).size !== todos.length) return null;

  const rawAffirmations = version === 1 ? [] : value["affirmations"];
  if (!Array.isArray(rawAffirmations) || !rawAffirmations.every((a) => typeof a === "string" && a !== "")) return null;

  const rawGrace = version === 3 ? value["grace"] : [];
  if (!Array.isArray(rawGrace) || !rawGrace.every(isDateKey)) return null;

  const rawChecks = value["checks"];
  if (!isRecord(rawChecks)) return null;
  const checks: Record<string, true> = {};
  for (const [key, flag] of Object.entries(rawChecks)) {
    if (flag !== true) continue; // only "done" is ever stored
    const [id, date] = key.split("|");
    if (id === undefined || !habits.some((h) => h.id === id) || !isDateKey(date)) continue;
    checks[key] = true;
  }

  return { version: 3, range: parsedRange, habits, grace: [...new Set(rawGrace as DateKey[])].sort(), todos, affirmations: rawAffirmations as string[], checks: checks as AppState["checks"] };
}

export const serializeState = (state: AppState): string => JSON.stringify(state, null, 2);

export function parseJson(text: string): AppState | null {
  try {
    return parseState(JSON.parse(text) as unknown);
  } catch {
    return null;
  }
}

/** Minimal slice of the Storage API, so tests can pass a fake. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadState(store: KeyValueStore | null): AppState {
  try {
    const raw = store?.getItem(STORAGE_KEY) ?? null;
    return (raw === null ? null : parseJson(raw)) ?? createDefaultState();
  } catch {
    return createDefaultState();
  }
}

export function saveState(store: KeyValueStore | null, state: AppState): boolean {
  try {
    store?.setItem(STORAGE_KEY, serializeState(state));
    return store !== null;
  } catch {
    return false; // private mode / quota: keep working in memory
  }
}
