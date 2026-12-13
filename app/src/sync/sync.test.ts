import { describe, expect, it } from "vitest";
import { createClient, isScriptUrl, newStamp } from "./client";
import { SyncEngine, type MetaStore, type SyncMeta, type SyncSnapshot } from "./engine";
import { deployFakeScript, type FakeScript } from "./fake-sheet";
import { appsScriptSource } from "./script";
import { decodeConnection, encodeConnection } from "./code";
import { asDateKey, listPeriods, periodStartOf } from "../domain/periods";
import { createDefaultState, asHabitId, asTodoId } from "../domain/habits";
import { reducer } from "../domain/reducer";
import { DEFAULT_RANGE } from "../domain/config";
import type { Action, AppState } from "../domain/types";

const d = asDateKey;
const config = { url: "https://script.google.com/macros/s/AKfy-123/exec", key: "secret-key" };
const day = (s: string) => periodStartOf("daily", d(s), DEFAULT_RANGE);

/** One phone: its own state, its own memory of the sheet, talking to a shared fake script. */
let clock = 0; // shared, so every save in a test gets its own stamp
function phone(script: FakeScript, key = config.key, duringRequest?: () => void) {
  let state = createDefaultState();
  let meta: SyncMeta = { baseSavedAt: null, dirty: false };
  let snapshot: SyncSnapshot | null = null;
  const store: MetaStore = { read: () => meta, write: (m) => void (meta = m) };
  const engine = new SyncEngine({
    client: createClient({ ...config, key }, async (url, init) => { duringRequest?.(); return script.fetch(url, init); }),
    meta: store,
    getState: () => state,
    adopt: (s) => void (state = s),
    now: () => `stamp-${clock++}`,
    onChange: (s) => void (snapshot = s),
  });
  return {
    engine,
    get state() { return state; },
    get meta() { return meta; },
    get snapshot() { return snapshot; },
    set offlineMeta(m: SyncMeta) { meta = m; },
    do(action: Action) { state = reducer(state, action); engine.markDirty(); },
    setState(s: AppState) { state = s; },
  };
}

const tick = (name: string, date: string, today = date): Action => ({
  type: "toggle", habitId: asHabitId(`daily-${name}`), period: day(date), today: d(today),
});

describe("script url check", () => {
  it("accepts web app urls only", () => {
    expect(isScriptUrl(config.url)).toBe(true);
    expect(isScriptUrl("https://script.google.com/a/macros/example.com/s/AKfy/exec")).toBe(true);
    for (const bad of ["", "http://script.google.com/macros/s/x/exec", "https://script.google.com/macros/s/x/dev", "https://evil.example/macros/s/x/exec", "https://script.google.com/macros/d/x/edit"]) {
      expect(isScriptUrl(bad)).toBe(false);
    }
  });
});

describe("connection code", () => {
  it("round-trips and rejects anything else", () => {
    expect(decodeConnection(encodeConnection(config))).toEqual(config);
    expect(decodeConnection(`  ${encodeConnection(config)}\n`)).toEqual(config);
    for (const bad of ["", "hello", "TGS1.", "TGS1.!!!", "TGS1." + btoa("{}"), "TGS1." + btoa(JSON.stringify({ url: "https://evil.example/exec", key: "k" })), "TGS1." + btoa(JSON.stringify({ url: config.url, key: "" }))]) {
      expect(decodeConnection(bad)).toBeNull();
    }
  });
});

describe("version stamps", () => {
  it("are unique even for the same millisecond", () => {
    const t = new Date("2027-03-17T09:00:00.000Z");
    const seen = new Set(Array.from({ length: 500 }, () => newStamp(t)));
    expect(seen.size).toBe(500);
    expect(newStamp(t, () => 0)).toBe("2027-03-17T09:00:00.000Z-000000");
  });
});

describe("the sheet script", () => {
  it("embeds the key and refuses requests without it", async () => {
    expect(appsScriptSource("abc123")).toContain("var SECRET = 'abc123';");
    expect(appsScriptSource("abc123")).not.toContain("__SECRET__");
    const sheet = deployFakeScript("right");
    const wrong = await createClient({ ...config, key: "wrong" }, sheet.fetch).load();
    expect(wrong).toMatchObject({ kind: "error", offline: false });
    expect((wrong as { message: string }).message).toMatch(/key/);
    const bad = await createClient({ ...config, key: "wrong" }, sheet.fetch).save(null, createDefaultState(), "t1", false);
    expect(bad.kind).toBe("error");
    expect(sheet.spreadsheet.getSheetByName("Trophy Glow data")?.getLastRow() ?? 0).toBe(0);
  });

  it("round-trips a full year of data across several cells, and lays out readable tabs", async () => {
    const sheet = deployFakeScript(config.key);
    let s = createDefaultState();
    const today = d("2027-12-31");
    for (const date of listPeriods("daily", DEFAULT_RANGE)) s = reducer(s, { type: "setAll", frequency: "daily", period: date, done: true, today });
    s = reducer(s, { type: "addTodo", id: asTodoId("t1"), text: "=SUM(1,2) call mom", due: d("2027-03-01"), today });
    s = reducer(s, { type: "addAffirmation", text: "I am 100% here" });
    const client = createClient(config, sheet.fetch);
    expect(await client.save(null, s, "2027-03-17T09:00:00.000Z", false)).toEqual({ kind: "saved", savedAt: "2027-03-17T09:00:00.000Z" });
    const rows = sheet.spreadsheet.rows("Trophy Glow data");
    expect(rows.length).toBeGreaterThan(3); // chunked
    const loaded = await client.load();
    expect(loaded.kind).toBe("data");
    if (loaded.kind === "data") {
      expect(loaded.state).toEqual(s);
      expect(loaded.savedAt).toBe("2027-03-17T09:00:00.000Z");
    }
    expect(sheet.spreadsheet.rows("Habits")[1]).toEqual(["Say today's affirmation", "daily", "2027-01-01", ""]);
    expect(sheet.spreadsheet.rows("Checks")).toHaveLength(1 + 365 * 9);
    expect(sheet.spreadsheet.rows("To-dos")[1]).toEqual(["=SUM(1,2) call mom", "2027-03-01", "2027-12-31", ""]);
    expect(sheet.spreadsheet.rows("Summary").find((r) => r[0] === "Checkmarks")?.[1]).toBe(String(365 * 9));
  });

  it("reports an empty sheet, and non-script replies as a setup problem", async () => {
    const sheet = deployFakeScript(config.key);
    expect(await createClient(config, sheet.fetch).load()).toEqual({ kind: "empty" });
    const html = createClient(config, async () => ({ text: async () => "<html>Sign in</html>" }));
    expect(await html.load()).toMatchObject({ kind: "error", offline: false });
    const offline = createClient(config, async () => { throw new TypeError("x"); });
    expect(await offline.load()).toMatchObject({ kind: "error", offline: true });
  });

  it("refuses a stale save but accepts a forced one", async () => {
    const sheet = deployFakeScript(config.key);
    const client = createClient(config, sheet.fetch);
    const s = createDefaultState();
    await client.save(null, s, "v1", false);
    expect((await client.save("v0", s, "v2", false)).kind).toBe("conflict");
    expect((await client.save("v1", s, "v2", false)).kind).toBe("saved");
    expect((await client.save("old", s, "v3", true)).kind).toBe("saved");
  });
});

describe("two phones and one sheet", () => {
  it("first phone uploads, second phone with a fresh app downloads", async () => {
    const sheet = deployFakeScript(config.key);
    const a = phone(sheet);
    a.do(tick("spf", "2027-03-17"));
    await a.engine.pull(); // empty sheet -> upload
    expect(a.snapshot).toMatchObject({ status: "idle", message: "Saved to your sheet." });
    expect(a.meta.dirty).toBe(false);

    const b = phone(sheet); // never used, nothing unsaved
    await b.engine.pull();
    expect(b.state).toEqual(a.state);
    expect(b.snapshot?.message).toMatch(/Loaded the latest/);
  });

  it("changes flow both ways without prompts when only one side changes at a time", async () => {
    const sheet = deployFakeScript(config.key);
    const a = phone(sheet), b = phone(sheet);
    a.do(tick("spf", "2027-03-17")); await a.engine.pull();
    await b.engine.pull();
    b.do(tick("moisturizer", "2027-03-17")); await b.engine.push();
    await a.engine.pull(); // a had nothing unsaved -> takes b's
    expect(Object.keys(a.state.checks).sort()).toEqual(["daily-moisturizer|2027-03-17", "daily-spf|2027-03-17"]);
    expect(a.snapshot?.status).toBe("idle");
  });

  it("stops and asks when both changed, and neither choice loses the other silently", async () => {
    const sheet = deployFakeScript(config.key);
    const a = phone(sheet), b = phone(sheet);
    a.do(tick("spf", "2027-03-17")); await a.engine.pull();
    await b.engine.pull();
    // both change; b syncs first
    a.do(tick("hair-routine", "2027-03-17"));
    b.do(tick("vitamins", "2027-03-17")); await b.engine.push();
    await a.engine.pull();
    expect(a.snapshot?.status).toBe("conflict");
    expect(a.snapshot?.conflict?.state).toEqual(b.state);
    expect(Object.keys(a.state.checks)).toContain("daily-hair-routine|2027-03-17"); // a's work untouched
    await a.engine.pull(); // a second pull must not clobber the pending decision
    expect(a.snapshot?.status).toBe("conflict");

    await a.engine.useSheet();
    expect(a.state).toEqual(b.state);
    expect(a.snapshot?.status).toBe("idle");
    expect(a.meta.dirty).toBe(false);
  });

  it("'keep this device' overwrites the sheet and the other phone then follows", async () => {
    const sheet = deployFakeScript(config.key);
    const a = phone(sheet), b = phone(sheet);
    a.do(tick("spf", "2027-03-17")); await a.engine.pull();
    await b.engine.pull();
    a.do(tick("hair-routine", "2027-03-17"));
    b.do(tick("vitamins", "2027-03-17")); await b.engine.push();
    await a.engine.pull();
    await a.engine.keepThisDevice();
    expect(a.snapshot?.status).toBe("idle");
    await b.engine.pull();
    expect(b.state).toEqual(a.state);
  });

  it("push-time conflicts are caught too (the other phone saved during the gap)", async () => {
    const sheet = deployFakeScript(config.key);
    const a = phone(sheet), b = phone(sheet);
    a.do(tick("spf", "2027-03-17")); await a.engine.pull();
    await b.engine.pull();
    b.do(tick("vitamins", "2027-03-17")); await b.engine.push();
    a.do(tick("hair-routine", "2027-03-17")); await a.engine.push(); // a never pulled in between
    expect(a.snapshot?.status).toBe("conflict");
    expect(sheet.requests.length).toBeGreaterThan(0);
  });

  it("offline: keeps changes marked unsaved, then catches up", async () => {
    const sheet = deployFakeScript(config.key);
    const a = phone(sheet);
    a.do(tick("spf", "2027-03-17")); await a.engine.pull();
    sheet.offline = true;
    a.do(tick("vitamins", "2027-03-17")); await a.engine.push();
    expect(a.snapshot?.status).toBe("offline");
    expect(a.meta.dirty).toBe(true);
    sheet.offline = false;
    await a.engine.pull();
    expect(a.snapshot).toMatchObject({ status: "idle" });
    expect(a.meta.dirty).toBe(false);
    const fresh = phone(sheet); await fresh.engine.pull();
    expect(fresh.state).toEqual(a.state);
  });

  it("a tap during a save stays marked unsaved", async () => {
    const sheet = deployFakeScript(config.key);
    let tapped = false;
    const a = phone(sheet, config.key, () => {
      if (tapped) return;
      tapped = true;
      a.do(tick("vitamins", "2027-03-17")); // a tap while the request is in flight
    });
    a.do(tick("spf", "2027-03-17"));
    await a.engine.push();
    expect(a.meta.dirty).toBe(true);
    await a.engine.push();
    expect(a.meta.dirty).toBe(false);
  });

  it("a wrong key never touches local data", async () => {
    const sheet = deployFakeScript("right");
    const a = phone(sheet, "wrong");
    a.do(tick("spf", "2027-03-17"));
    const before = a.state;
    await a.engine.pull();
    expect(a.snapshot).toMatchObject({ status: "error" });
    expect(a.state).toBe(before);
    expect(a.meta.dirty).toBe(true);
  });
});
