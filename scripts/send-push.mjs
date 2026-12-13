// Sends the daily Trophy Glow reminder. Run by GitHub Actions every hour;
// it only sends at 7 AM, 12 PM and 9 PM Eastern, and reuses the app's own affirmation schedule.
import fs from "node:fs";
import { createRequire } from "node:module";
import { analyze, decide } from "./status.mjs";

// Same affirmations and rotation as the app (app/src/domain/affirmations.ts).
const dataSource = fs.readFileSync(new URL("../app/src/domain/affirmation-data.ts", import.meta.url), "utf8");
const objectText = dataSource.slice(dataSource.indexOf("{"), dataSource.lastIndexOf("} as const") + 1);
const AFFIRMATIONS = new Function(`return (${objectText});`)();
const SLOT_ORDER = ["morning", "midday", "night"];
const EPOCH = Date.UTC(2027, 0, 1);
const mod = (n, m) => ((n % m) + m) % m;
function pick(slot, date) {
  const [y, m, d] = date.split("-").map(Number);
  const days = Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 86_400_000);
  return mod(days + SLOT_ORDER.indexOf(slot) * 11, AFFIRMATIONS[slot].length);
}

const tz = "America/New_York";
const now = process.env.NOW ? new Date(process.env.NOW) : new Date();
const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
  .formatToParts(now).map(p => [p.type, p.value]));
const date = `${parts.year}-${parts.month}-${parts.day}`, hour = +parts.hour;

const SLOTS = {
  7:  { slot: "morning", title: "🌸 Morning Glow time" },
  12: { slot: "midday",  title: "🌤 Midday boost" },
  21: { slot: "night",   title: "🌙 Night Glow time" }
};
const chosen = process.env.FORCE_SLOT ? Object.values(SLOTS).find(s => s.slot === process.env.FORCE_SLOT) : SLOTS[hour];
if (!chosen) { console.log(`ET hour ${hour}: nothing to send.`); process.exit(0); }

// Optional: look at the real state (from the sheet) so we only nudge when it helps.
async function loadState() {
  if (process.env.STATE_FILE) return JSON.parse(fs.readFileSync(process.env.STATE_FILE, "utf8"));
  const { SHEET_URL, SHEET_KEY } = process.env;
  if (!SHEET_URL || !SHEET_KEY) return null;
  try {
    const res = await fetch(SHEET_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "load", key: SHEET_KEY }), redirect: "follow" });
    const data = await res.json();
    return data.ok && !data.empty ? data.state : null;
  } catch (e) {
    console.log("Couldn't read the sheet, sending the usual reminder:", e.message);
    return null;
  }
}

let title = chosen.title;
let body = AFFIRMATIONS[chosen.slot][pick(chosen.slot, date)];
const state = await loadState();
if (state) {
  const status = analyze(state, date);
  const choice = decide(chosen.slot, status);
  console.log(`${date} ${chosen.slot}:`, JSON.stringify(status), "->", choice.send ? "send" : `skip (${choice.reason})`);
  if (!choice.send) process.exit(0);
  if (choice.title) title = choice.title;
  if (choice.body) body = choice.body;
}
const payload = JSON.stringify({ title, body, tag: chosen.slot });
console.log(`${date} ${chosen.slot}: ${body}`);
if (process.env.DRY_RUN) process.exit(0);

const webpush = createRequire(import.meta.url)("web-push");
webpush.setVapidDetails("mailto:noreply@users.noreply.github.com", process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
let subs = JSON.parse(process.env.PUSH_SUBSCRIPTION);
if (!Array.isArray(subs)) subs = [subs];
let failed = 0;
for (const sub of subs) {
  try { await webpush.sendNotification(sub, payload, { TTL: 3600 }); console.log("sent"); }
  catch (e) { failed++; console.error("failed:", e.statusCode, e.body || e.message); }
}
if (failed === subs.length) process.exit(1);
