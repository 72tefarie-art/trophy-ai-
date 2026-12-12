// Sends the daily Trophy Glow reminder. Run by GitHub Actions every hour;
// it only sends at 7 AM, 12 PM and 9 PM Eastern, and reuses the app's own affirmation schedule.
import fs from "node:fs";
import { createRequire } from "node:module";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const data = html.match(/window\.AFFIRMATIONS\s*=\s*(\{[\s\S]*?\});/)[1];
const sched = html.match(/\/\*SCHED-START\*\/([\s\S]*?)\/\*SCHED-END\*\//)[1];
const AFFIRMATIONS = JSON.parse(data);
const { sched: pick } = new Function("AFFIRMATIONS", sched + "; return {sched};")(AFFIRMATIONS);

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

const body = AFFIRMATIONS[chosen.slot][pick(chosen.slot, date)];
const payload = JSON.stringify({ title: chosen.title, body, tag: chosen.slot });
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
