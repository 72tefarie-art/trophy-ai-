import { describe, expect, it } from "vitest";
import { asDateKey, addDays, listPeriods, periodStartOf, periodLabel, weekStart } from "./periods";
import { reducer } from "./reducer";
import { createDefaultState, asHabitId } from "./habits";
import { checkKey, progressFor, progressIn } from "./select";
import { computeStats, dailyStreaks } from "./stats";
import { parseJson, serializeState, loadState, saveState } from "../state/storage";
import { DEFAULT_RANGE, STORAGE_KEY } from "./config";
import type { AppState, PeriodStart } from "./types";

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
    expect(progressIn(added, "daily", daily("2027-01-09")).total).toBe(8);
    expect(progressIn(added, "daily", daily("2027-01-10")).total).toBe(9);
    expect(reducer(added, { type: "addHabit", id: asHabitId("custom-2"), name: "stretch", frequency: "daily", today })).toBe(added);
    expect(reducer(s, { type: "addHabit", id: asHabitId("x"), name: "   ", frequency: "daily", today })).toBe(s);
  });
  it("archiving keeps history but stops counting later periods", () => {
    let s = fresh();
    const h = firstDaily(s);
    s = reducer(s, { type: "toggle", habitId: h.id, period: daily("2027-01-05"), today });
    s = reducer(s, { type: "archiveHabit", habitId: h.id, today });
    expect(progressIn(s, "daily", daily("2027-01-05")).total).toBe(8); // before archive: still counted
    expect(progressIn(s, "daily", daily("2027-01-10")).total).toBe(7); // the current period too: gone at once
    expect(progressIn(s, "daily", daily("2027-01-11")).total).toBe(7);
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
    expect(dailyStats.soFar).toEqual({ done: 16, total: 16 });
    expect(dailyStats.total.total).toBe(8 * 365);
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
