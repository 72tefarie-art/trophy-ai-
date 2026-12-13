import { describe, expect, it } from "vitest";
import { asDateKey, addDays, listPeriods, periodStartOf, periodLabel, weekStart } from "./periods";
import { reducer } from "./reducer";
import { createDefaultState, asHabitId } from "./habits";
import { checkKey, progressFor, progressIn } from "./select";
import { computeStats, dailyStreaks } from "./stats";
import { parseJson, serializeState, loadState, saveState } from "../state/storage";
import { DEFAULT_RANGE, STORAGE_KEY } from "./config";
import type { AppState, PeriodStart } from "./types";
import { affirmationFor, slotForHour, SLOTS } from "./affirmations";
import { BUILT_IN_AFFIRMATIONS } from "./affirmation-data";
import { asTodoId } from "./habits";
import { completed, doneToday, dueNow, isOverdue, upcoming } from "./todos";

const d = asDateKey;
const range = DEFAULT_RANGE;
const daily = (s: string) => periodStartOf("daily", d(s), range);

describe("periods", () => {
  it("covers 2027 with the expected number of periods", () => {
    expect(listPeriods("daily", range)).toHaveLength(365);
    expect(listPeriods("weekly", range)).toHaveLength(53);
    expect(listPeriods("biweekly", range)).toHaveLength(27);
    expect(listPeriods("monthly", range)).toHaveLength(12);
  });
  it("weeks start on Monday", () => {
    expect(weekStart(d("2027-01-01"))).toBe("2026-12-28");
    expect(weekStart(d("2027-01-04"))).toBe("2027-01-04");
  });
  it("rejects impossible dates", () => {
    expect(() => d("2027-02-30")).toThrow();
    expect(() => d("nope")).toThrow();
  });
  it("is stable across daylight saving", () => {
    expect(addDays(d("2027-03-13"), 1)).toBe("2027-03-14");
    expect(addDays(d("2027-11-06"), 1)).toBe("2027-11-07");
  });
  it("biweekly blocks are 14 days and contiguous", () => {
    const blocks = listPeriods("biweekly", range);
    for (let i = 1; i < blocks.length; i++) expect(addDays(blocks[i - 1]!, 14)).toBe(blocks[i]);
  });
  it("labels", () => {
    expect(periodLabel("monthly", periodStartOf("monthly", d("2027-02-10"), range))).toBe("February 2027");
  });
});

function fresh(): AppState {
  return createDefaultState();
}
const firstDaily = (s: AppState) => s.habits.find((h) => h.frequency === "daily")!;

describe("reducer", () => {
  const today = d("2027-01-10");
  it("toggles a check on and off", () => {
    const s = fresh();
    const h = firstDaily(s);
    const on = reducer(s, { type: "toggle", habitId: h.id, period: daily("2027-01-05"), today });
    expect(on.checks[checkKey(h.id, daily("2027-01-05"))]).toBe(true);
    const off = reducer(on, { type: "toggle", habitId: h.id, period: daily("2027-01-05"), today });
    expect(Object.keys(off.checks)).toHaveLength(0);
  });
  it("ignores the future and non-period-start keys", () => {
    const s = fresh();
    const h = s.habits.find((x) => x.frequency === "weekly")!;
    expect(reducer(s, { type: "toggle", habitId: h.id, period: daily("2027-02-01"), today })).toBe(s);
    // Wednesday is not a weekly period start
    expect(reducer(s, { type: "toggle", habitId: h.id, period: daily("2027-01-06") as unknown as PeriodStart, today })).toBe(s);
  });
  it("ignores unknown habits", () => {
    const s = fresh();
    expect(reducer(s, { type: "toggle", habitId: asHabitId("ghost"), period: daily("2027-01-05"), today })).toBe(s);
  });
  it("adds habits without counting past periods, and rejects duplicates and blanks", () => {
    const s = fresh();
    const id = asHabitId("custom-1");
    const added = reducer(s, { type: "addHabit", id, name: "  Stretch  ", frequency: "daily", today });
    const habit = added.habits.find((h) => h.id === id)!;
    expect(habit.name).toBe("Stretch");
    expect(habit.createdAt).toBe("2027-01-10");
    expect(progressIn(added, "daily", daily("2027-01-09")).total).toBe(9);
    expect(progressIn(added, "daily", daily("2027-01-10")).total).toBe(10);
    expect(reducer(added, { type: "addHabit", id: asHabitId("custom-2"), name: "stretch", frequency: "daily", today })).toBe(added);
    expect(reducer(s, { type: "addHabit", id: asHabitId("x"), name: "   ", frequency: "daily", today })).toBe(s);
  });
  it("archiving keeps history but stops counting later periods", () => {
    let s = fresh();
    const h = firstDaily(s);
    s = reducer(s, { type: "toggle", habitId: h.id, period: daily("2027-01-05"), today });
    s = reducer(s, { type: "archiveHabit", habitId: h.id, today });
    expect(progressIn(s, "daily", daily("2027-01-05")).total).toBe(9); // before archive: still counted
    expect(progressIn(s, "daily", daily("2027-01-10")).total).toBe(8); // the current period too: gone at once
    expect(progressIn(s, "daily", daily("2027-01-11")).total).toBe(8);
  });
  it("archiving a monthly habit removes it from the current month, not earlier ones", () => {
    let s = fresh();
    const h = s.habits.find((x) => x.frequency === "monthly")!;
    const today = d("2027-03-17");
    s = reducer(s, { type: "archiveHabit", habitId: h.id, today });
    const month = (k: string) => periodStartOf("monthly", d(k), range);
    expect(progressIn(s, "monthly", month("2027-02-01")).total).toBe(2);
    expect(progressIn(s, "monthly", month("2027-03-01")).total).toBe(1);
  });
  it("validates the range", () => {
    const s = fresh();
    expect(reducer(s, { type: "setRange", range: { start: d("2027-05-01"), end: d("2027-04-01") } })).toBe(s);
    expect(reducer(s, { type: "setRange", range: { start: d("2020-01-01"), end: d("2030-01-01") } })).toBe(s);
    expect(reducer(s, { type: "setRange", range: { start: d("2027-01-01"), end: d("2027-06-30") } }).range.end).toBe("2027-06-30");
  });
});

describe("stats", () => {
  const allDaily = (s: AppState, from: string, to: string): AppState => {
    let next = s;
    const today = d(to);
    for (const day of listPeriods("daily", { start: d(from), end: d(to) })) {
      for (const h of s.habits.filter((x) => x.frequency === "daily")) {
        next = reducer(next, { type: "toggle", habitId: h.id, period: daily(day), today });
      }
    }
    return next;
  };

  it("counts consecutive full days and resets after a miss", () => {
    let s = allDaily(fresh(), "2027-01-01", "2027-01-05");
    expect(dailyStreaks(s, d("2027-01-05"))).toEqual({ current: 5, best: 5 });
    // today unfinished doesn't break it
    expect(dailyStreaks(s, d("2027-01-06")).current).toBe(5);
    // a fully missed day breaks it
    expect(dailyStreaks(s, d("2027-01-07"))).toEqual({ current: 0, best: 5 });
    s = allDaily(s, "2027-01-07", "2027-01-08");
    expect(dailyStreaks(s, d("2027-01-08"))).toEqual({ current: 2, best: 5 });
  });
  it("overall percentages", () => {
    const s = allDaily(fresh(), "2027-01-01", "2027-01-02");
    const st = computeStats(s, d("2027-01-02"));
    const dailyStats = st.byFrequency.find((f) => f.frequency === "daily")!;
    expect(dailyStats.soFar).toEqual({ done: 18, total: 18 });
    expect(dailyStats.total.total).toBe(9 * 365);
    expect(progressFor(s, "monthly").total).toBe(2 * 12);
    expect(st.heatmap).toHaveLength(365);
  });
});

describe("storage", () => {
  it("round-trips state", () => {
    const s = reducer(fresh(), { type: "toggle", habitId: firstDaily(fresh()).id, period: daily("2027-01-02"), today: d("2027-01-02") });
    expect(parseJson(serializeState(s))).toEqual(s);
  });
  it("rejects garbage and wrong shapes", () => {
    for (const bad of ["", "{", "[]", "null", '{"version":2}', '{"version":1,"range":{"start":"x","end":"y"},"habits":[],"checks":{}}']) {
      expect(parseJson(bad)).toBeNull();
    }
    const s = fresh();
    const dupe = JSON.stringify({ ...s, habits: [...s.habits, s.habits[0]] });
    expect(parseJson(dupe)).toBeNull();
  });
  it("drops checks for unknown habits or bad dates", () => {
    const s = fresh();
    const id = firstDaily(s).id;
    const text = JSON.stringify({ ...s, checks: { [`${id}|2027-01-02`]: true, "ghost|2027-01-02": true, [`${id}|nope`]: true, [`${id}|2027-01-03`]: false } });
    expect(Object.keys(parseJson(text)!.checks)).toEqual([`${id}|2027-01-02`]);
  });
  it("falls back to defaults on corrupt or unavailable storage", () => {
    const mem = new Map<string, string>([[STORAGE_KEY, "corrupt"]]);
    const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    expect(loadState(store)).toEqual(createDefaultState());
    expect(loadState(null)).toEqual(createDefaultState());
    expect(saveState(store, fresh())).toBe(true);
    expect(saveState({ getItem: () => null, setItem: () => { throw new Error("quota"); } }, fresh())).toBe(false);
  });
});

describe("to-dos", () => {
  const today = d("2027-03-10");
  const add = (s: AppState, id: string, text: string, due: string | null) =>
    reducer(s, { type: "addTodo", id: asTodoId(id), text, due: due === null ? null : d(due), today });

  it("adds, completes, reopens and deletes", () => {
    let s = add(fresh(), "a", "  Book facial  ", "2027-03-10");
    expect(s.todos[0]!.text).toBe("Book facial");
    s = reducer(s, { type: "toggleTodo", todoId: asTodoId("a"), today });
    expect(s.todos[0]!.doneAt).toBe("2027-03-10");
    s = reducer(s, { type: "toggleTodo", todoId: asTodoId("a"), today });
    expect(s.todos[0]!.doneAt).toBeNull();
    s = reducer(s, { type: "deleteTodo", todoId: asTodoId("a") });
    expect(s.todos).toHaveLength(0);
  });
  it("rejects blanks, duplicate ids and unknown ids", () => {
    const s = add(fresh(), "a", "x", null);
    expect(add(s, "b", "   ", null)).toBe(s);
    expect(add(s, "a", "again", null)).toBe(s);
    expect(reducer(s, { type: "toggleTodo", todoId: asTodoId("zzz"), today })).toBe(s);
    expect(reducer(s, { type: "deleteTodo", todoId: asTodoId("zzz") })).toBe(s);
  });
  it("sorts into today, upcoming and finished", () => {
    let s = fresh();
    s = add(s, "late", "overdue", "2027-03-01");
    s = add(s, "now", "today", "2027-03-10");
    s = add(s, "none", "no date", null);
    s = add(s, "soon", "later", "2027-03-20");
    expect(dueNow(s.todos, today).map((t) => t.text)).toEqual(["overdue", "today", "no date"]);
    expect(upcoming(s.todos, today).map((t) => t.text)).toEqual(["later"]);
    expect(isOverdue(s.todos[0]!, today)).toBe(true);
    s = reducer(s, { type: "toggleTodo", todoId: asTodoId("now"), today });
    expect(dueNow(s.todos, today).map((t) => t.text)).toEqual(["overdue", "no date"]);
    expect(doneToday(s.todos, today).map((t) => t.text)).toEqual(["today"]);
    expect(completed(s.todos)).toHaveLength(1);
  });
  it("never changes habit progress or streaks", () => {
    const before = computeStats(fresh(), today);
    const after = computeStats(add(fresh(), "a", "x", "2027-03-10"), today);
    expect(after.overall).toEqual(before.overall);
    expect(after.streaks).toEqual(before.streaks);
  });
});

describe("affirmations", () => {
  const s = fresh();
  it("picks by time of day", () => {
    expect([5, 10, 11, 16, 17, 23].map(slotForHour)).toEqual(["morning", "morning", "midday", "midday", "night", "night"]);
  });
  it("never repeats on consecutive days, never says the same line twice in a day, and uses everything evenly", () => {
    for (const slot of SLOTS) {
      const used = new Map<string, number>();
      let prev = "";
      for (const day of listPeriods("daily", range)) {
        const line = affirmationFor(s, day, slot);
        expect(line).not.toBe(prev);
        prev = line;
        used.set(line, (used.get(line) ?? 0) + 1);
      }
      expect(used.size).toBe(BUILT_IN_AFFIRMATIONS[slot].length);
      expect(Math.max(...used.values()) - Math.min(...used.values())).toBeLessThanOrEqual(1);
    }
    for (const day of listPeriods("daily", range)) {
      expect(new Set(SLOTS.map((slot) => affirmationFor(s, day, slot))).size).toBe(3);
    }
  });
  it("is stable when the tracking range changes", () => {
    const moved = reducer(s, { type: "setRange", range: { start: d("2027-02-01"), end: d("2027-12-31") } });
    expect(affirmationFor(moved, d("2027-05-05"), "night")).toBe(affirmationFor(s, d("2027-05-05"), "night"));
  });
  it("works before the epoch", () => {
    expect(affirmationFor(s, d("2026-12-13"), "morning")).not.toBe("");
  });
  it("mixes in custom affirmations, rejects blanks and duplicates, and can remove them", () => {
    let next = reducer(s, { type: "addAffirmation", text: "  I am calm  " });
    expect(next.affirmations).toEqual(["I am calm"]);
    expect(reducer(next, { type: "addAffirmation", text: "i am CALM" })).toBe(next);
    expect(reducer(next, { type: "addAffirmation", text: " " })).toBe(next);
    expect(reducer(next, { type: "removeAffirmation", text: "nope" })).toBe(next);
    const seen = new Set(listPeriods("daily", range).map((day) => affirmationFor(next, day, "morning")));
    expect(seen.has("I am calm")).toBe(true);
    next = reducer(next, { type: "removeAffirmation", text: "I am calm" });
    expect(next.affirmations).toEqual([]);
  });
});

describe("migration", () => {
  it("reads an old version 1 export and keeps its habits and checks", () => {
    const v1 = { version: 1, range, habits: [{ id: "h1", name: "Old", frequency: "daily", createdAt: "2027-01-01", archivedAt: null }], checks: { "h1|2027-01-02": true } };
    const out = parseJson(JSON.stringify(v1))!;
    expect(out.version).toBe(2);
    expect(out.todos).toEqual([]);
    expect(out.affirmations).toEqual([]);
    expect(Object.keys(out.checks)).toEqual(["h1|2027-01-02"]);
  });
  it("round-trips todos and affirmations, and rejects bad ones", () => {
    let s = reducer(fresh(), { type: "addTodo", id: asTodoId("t"), text: "x", due: d("2027-01-05"), today: d("2027-01-02") });
    s = reducer(s, { type: "addAffirmation", text: "I am here" });
    expect(parseJson(serializeState(s))).toEqual(s);
    expect(parseJson(JSON.stringify({ ...s, todos: [{ id: "t", text: "x", due: "bad", createdAt: "2027-01-01", doneAt: null }] }))).toBeNull();
    expect(parseJson(JSON.stringify({ ...s, affirmations: [1] }))).toBeNull();
  });
});
