import type { AppState } from "../domain/types";
import { parseState } from "../state/storage";

export interface SyncConfig {
  /** The "Web app" URL from the Apps Script deployment. */
  readonly url: string;
  /** The secret that the script checks on every request. */
  readonly key: string;
}

export type LoadResult =
  | { readonly kind: "empty" }
  | { readonly kind: "data"; readonly savedAt: string; readonly state: AppState }
  | { readonly kind: "error"; readonly message: string; readonly offline: boolean };

export type SaveResult =
  | { readonly kind: "saved"; readonly savedAt: string }
  | { readonly kind: "conflict"; readonly savedAt: string; readonly state: AppState }
  | { readonly kind: "error"; readonly message: string; readonly offline: boolean };

export interface RemoteClient {
  load(): Promise<LoadResult>;
  /** `base` is the version this device last saw. The sheet refuses (conflict) if it has moved on, unless `force`. */
  save(base: string | null, state: AppState, savedAt: string, force: boolean): Promise<SaveResult>;
}

export type FetchLike = (
  url: string,
  init: { method: "POST"; headers: Record<string, string>; body: string },
) => Promise<{ text(): Promise<string> }>;

const URL_PATTERN = /^https:\/\/script\.google\.com\/(?:a\/macros\/[^/]+|macros)\/s\/[\w-]+\/exec$/;
export const isScriptUrl = (url: string): boolean => URL_PATTERN.test(url.trim());

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

const BAD_ACCESS =
  "The sheet didn't answer like the Trophy Glow script. Check that the deployment is set to “Anyone” and the web app URL is the one ending in /exec.";

async function call(config: SyncConfig, body: Record<string, unknown>, fetchImpl: FetchLike): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; message: string; offline: boolean }> {
  let text: string;
  try {
    // text/plain keeps this a "simple" request, so the browser doesn't need a CORS preflight that Apps Script can't answer.
    const response = await fetchImpl(config.url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...body, key: config.key }),
    });
    text = await response.text();
  } catch {
    return { ok: false, message: "Can't reach Google right now.", offline: true };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, message: BAD_ACCESS, offline: false };
  }
  if (!isRecord(parsed)) return { ok: false, message: BAD_ACCESS, offline: false };
  if (parsed["ok"] !== true) {
    const error = parsed["error"];
    return { ok: false, message: error === "wrong key" ? "The key doesn't match the one in your script." : `The sheet reported: ${String(error)}`, offline: false };
  }
  return { ok: true, data: parsed };
}

export function createClient(config: SyncConfig, fetchImpl: FetchLike = (url, init) => fetch(url, { ...init, redirect: "follow" })): RemoteClient {
  const bad = (what: string): { kind: "error"; message: string; offline: false } => ({ kind: "error", message: `The sheet's ${what} wasn't readable. Your local data is untouched.`, offline: false });
  return {
    async load() {
      const r = await call(config, { action: "load" }, fetchImpl);
      if (!r.ok) return { kind: "error", message: r.message, offline: r.offline };
      if (r.data["empty"] === true) return { kind: "empty" };
      const state = parseState(r.data["state"]);
      const savedAt = r.data["savedAt"];
      if (!state || typeof savedAt !== "string") return bad("saved data");
      return { kind: "data", savedAt, state };
    },
    async save(base, state, savedAt, force) {
      const r = await call(config, { action: "save", baseSavedAt: base, savedAt, force, state }, fetchImpl);
      if (!r.ok) return { kind: "error", message: r.message, offline: r.offline };
      const stamp = r.data["savedAt"];
      if (typeof stamp !== "string") return bad("reply");
      if (r.data["conflict"] === true) {
        const theirs = parseState(r.data["state"]);
        return theirs ? { kind: "conflict", savedAt: stamp, state: theirs } : bad("saved data");
      }
      return { kind: "saved", savedAt: stamp };
    },
  };
}

/** A unique version stamp for a save: the time plus a random suffix, so two phones can never produce the same one. */
export function newStamp(now: Date = new Date(), random: () => number = Math.random): string {
  return `${now.toISOString()}-${Math.floor(random() * 36 ** 6).toString(36).padStart(6, "0")}`;
}
