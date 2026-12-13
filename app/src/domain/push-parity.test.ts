import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { createDefaultState } from "./habits";
import { affirmationFor } from "./affirmations";
import { asDateKey } from "./periods";

// The reminder script (scripts/send-push.mjs) must send the same line the app shows.
describe("reminder script matches the app", () => {
  const cases = [
    ["2027-03-15T11:10:00Z", "2027-03-15", "morning"],
    ["2027-07-01T16:10:00Z", "2027-07-01", "midday"],
    ["2027-11-30T02:10:00Z", "2027-11-29", "night"],
  ] as const;
  for (const [now, date, slot] of cases) {
    it(`${date} ${slot}`, () => {
      const out = execFileSync("node", ["../scripts/send-push.mjs"], { env: { ...process.env, DRY_RUN: "1", NOW: now, FORCE_SLOT: slot }, encoding: "utf8" });
      expect(out).toContain(affirmationFor(createDefaultState(), asDateKey(date), slot));
    });
  }
});
