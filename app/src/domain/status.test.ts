import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { analyze, decide, PAUSE_AFTER_DAYS } from "../../../scripts/status.mjs";
import { createDefaultState } from "./habits";
import { reducer } from "./reducer";
import { asDateKey, listPeriods, addDays, periodStartOf } from "./periods";
import { DEFAULT_RANGE } from "./config";
import { dailyStreaks } from "./stats";
import { daysInactive } from "./insights";
import { progressIn } from "./select";
import type { AppState, DateKey } from "./types";

const d = asDateKey;

/** Small seeded random generator so the "random" states are the same every run. */
function rng(seed: number): () => number {
  let x = seed;
  return () => ((x = (x * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

function randomState(seed: number): { state: AppState; today: DateKey } {
  const next = rng(seed);
  let state = createDefaultState();
  const today = d("2027-02-20");
  const days = listPeriods("daily", { start: d("2027-01-01"), end: today });
  for (const day of days) {
    const roll = next();
    if (roll < 0.15) continue; // a day with nothing
    for (const habit of state.habits.filter((h) => h.frequency === "daily")) {
      if (roll > 0.5 || next() < 0.7) state = reducer(state, { type: "toggle", habitId: habit.id, period: day, today });
    }
    if (next() < 0.05) state = reducer(state, { type: "useGrace", date: day, today });
  }
  if (next() < 0.5) state = reducer(state, { type: "archiveHabit", habitId: state.habits[2]!.id, today: addDays(today, -10) });
  return { state, today };
}

describe("reminder status matches the app's own rules", () => {
  for (let seed = 1; seed <= 40; seed++) {
    it(`random state ${seed}`, () => {
      const { state, today } = randomState(seed);
      // Also after the user has JSON round-tripped it, like the sheet does.
      const viaSheet = JSON.parse(JSON.stringify(state)) as AppState;
      const status = analyze(viaSheet, today);
      const progress = progressIn(state, "daily", periodStartOf("daily", today, state.range));
      expect(status.streak).toBe(dailyStreaks(state, today).current);
      expect(status.total).toBe(progress.total);
      expect(status.done).toBe(progress.done);
      expect(status.inactiveDays).toBe(daysInactive(state, today));
    });
  }
});

describe("when reminders speak", () => {
  const base = { total: 9, done: 3, left: 6, complete: false, streak: 0, graceToday: false, inactiveDays: 0 };
  it("stays quiet when today is done or a grace day", () => {
    expect(decide("morning", { ...base, complete: true, done: 9, left: 0 })).toMatchObject({ send: false });
    expect(decide("night", { ...base, graceToday: true })).toMatchObject({ send: false });
  });
  it("checks the streak at night, only if there is one", () => {
    expect(decide("night", { ...base, streak: 12 })).toEqual({ send: true, title: "🔥 Streak check", body: "6 to go tonight to keep your 12-day streak. A grace day works too." });
    expect(decide("night", base)).toEqual({ send: true });
    expect(decide("morning", { ...base, streak: 12 })).toEqual({ send: true });
  });
  it(`pauses after ${PAUSE_AFTER_DAYS} inactive days, with one kind goodbye`, () => {
    expect(decide("morning", { ...base, inactiveDays: 4 })).toEqual({ send: true });
    expect(decide("morning", { ...base, inactiveDays: 5 })).toMatchObject({ send: true, title: "💖 Taking a little break" });
    expect(decide("midday", { ...base, inactiveDays: 5 })).toMatchObject({ send: false });
    expect(decide("night", { ...base, inactiveDays: 5 })).toMatchObject({ send: false });
    expect(decide("morning", { ...base, inactiveDays: 6 })).toMatchObject({ send: false });
    expect(decide("morning", { ...base, inactiveDays: 40 })).toMatchObject({ send: false });
  });
  it("a brand new user (no activity yet) still gets reminders", () => {
    expect(decide("morning", { ...base, inactiveDays: null })).toEqual({ send: true });
  });
});

describe("the sender script with a saved state", () => {
  const dir = mkdtempSync(join(tmpdir(), "reminders-"));
  const run = (state: AppState, now: string, slot: string): string => {
    const file = join(dir, `s-${Math.random()}.json`);
    writeFileSync(file, JSON.stringify(state));
    return execFileSync("node", ["../scripts/send-push.mjs"], { env: { ...process.env, DRY_RUN: "1", NOW: now, FORCE_SLOT: slot, STATE_FILE: file }, encoding: "utf8" });
  };
  const doneThrough = (through: string): AppState => {
    let s = createDefaultState();
    for (const day of listPeriods("daily", { start: DEFAULT_RANGE.start, end: d(through) })) s = reducer(s, { type: "setAll", frequency: "daily", period: day, done: true, today: d(through) });
    return s;
  };

  it("skips when you're done, nudges the streak at night, pauses when away", () => {
    // 2027-03-10 9 PM Eastern = 2027-03-11 02:00Z
    expect(run(doneThrough("2027-03-10"), "2027-03-11T02:10:00Z", "night")).toMatch(/skip \(everything's already done today\)/);
    expect(run(doneThrough("2027-03-09"), "2027-03-11T02:10:00Z", "night")).toMatch(/Streak check|to go tonight to keep your 68-day streak/);
    expect(run(doneThrough("2027-03-04"), "2027-03-11T02:10:00Z", "night")).toMatch(/skip \(paused after 6 inactive days\)/);
    expect(run(doneThrough("2027-03-05"), "2027-03-10T11:10:00Z", "morning")).toMatch(/I'll pause the reminders|Taking a little break/);
  });
});
