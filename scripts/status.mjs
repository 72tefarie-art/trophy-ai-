// What the reminder sender needs to know about your day, worked out from the app's saved state.
// Mirrors the app's own rules (streaks with grace days, habits that start/stop mid-range);
// app/src/domain/status.test.ts checks the two agree.

const DAY = 86_400_000;
const toMs = (key) => { const [y, m, d] = key.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const addDays = (key, n) => new Date(toMs(key) + n * DAY).toISOString().slice(0, 10);

/** Days of inactivity after which reminders stop. */
export const PAUSE_AFTER_DAYS = 5;

export function analyze(state, today) {
  const habits = state.habits.filter((h) => h.frequency === "daily");
  const active = (day) => habits.filter((h) => h.createdAt <= day && (h.archivedAt === null || h.archivedAt > day));
  const checks = new Set(Object.keys(state.checks));
  const grace = new Set(state.grace ?? []);
  const doneOn = (day) => active(day).filter((h) => checks.has(`${h.id}|${day}`)).length;
  const completeOn = (day) => { const n = active(day).length; return n > 0 && doneOn(day) === n; };

  let cursor = today < state.range.end ? today : state.range.end;
  if (!completeOn(cursor)) cursor = addDays(cursor, -1);
  let streak = 0;
  while (cursor >= state.range.start) {
    if (completeOn(cursor)) streak += 1;
    else if (!grace.has(cursor)) break;
    cursor = addDays(cursor, -1);
  }

  let last = null;
  const consider = (date) => { if (date && date <= today && (last === null || date > last)) last = date; };
  for (const key of Object.keys(state.checks)) consider(key.slice(key.lastIndexOf("|") + 1));
  for (const todo of state.todos ?? []) consider(todo.doneAt);

  const total = active(today).length;
  const done = doneOn(today);
  return {
    total, done, left: total - done, complete: total > 0 && done === total,
    streak, graceToday: grace.has(today),
    inactiveDays: last === null ? null : Math.round((toMs(today) - toMs(last)) / DAY),
  };
}

/**
 * Earn the right to notify: say nothing when there's nothing to say.
 * Returns { send: false, reason } or { send: true, title?, body? } (missing fields = use the usual affirmation).
 */
export function decide(slot, status) {
  const away = status.inactiveDays;
  if (away !== null && away >= PAUSE_AFTER_DAYS) {
    if (away === PAUSE_AFTER_DAYS && slot === "morning") {
      return { send: true, title: "💖 Taking a little break", body: "I'll pause the reminders until you're back. Open Trophy Glow whenever you're ready." };
    }
    return { send: false, reason: `paused after ${away} inactive days` };
  }
  if (status.graceToday) return { send: false, reason: "grace day today" };
  if (status.complete) return { send: false, reason: "everything's already done today" };
  if (slot === "night" && status.streak > 0) {
    return { send: true, title: "🔥 Streak check", body: `${status.left} to go tonight to keep your ${status.streak}-day streak. A grace day works too.` };
  }
  return { send: true };
}
