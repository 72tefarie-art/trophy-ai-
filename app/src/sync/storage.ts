import type { SyncConfig } from "./client";
import type { MetaStore, SyncMeta } from "./engine";
import { isScriptUrl } from "./client";

const CONFIG_KEY = "trophy-sync:v1";
const META_KEY = "trophy-sync-meta:v1";
const DRAFT_KEY = "trophy-sync-draft:v1";

const store = (): Storage | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export function readConfig(): SyncConfig | null {
  try {
    const raw: unknown = JSON.parse(store()?.getItem(CONFIG_KEY) ?? "null");
    if (typeof raw === "object" && raw !== null) {
      const { url, key } = raw as Record<string, unknown>;
      if (typeof url === "string" && typeof key === "string" && isScriptUrl(url) && key !== "") return { url, key };
    }
  } catch {
    /* fall through */
  }
  return null;
}

export const writeConfig = (config: SyncConfig): void => {
  store()?.setItem(CONFIG_KEY, JSON.stringify(config));
};

export function clearSync(): void {
  store()?.removeItem(CONFIG_KEY);
  store()?.removeItem(META_KEY);
}

export const metaStore: MetaStore = {
  read(): SyncMeta {
    try {
      const raw: unknown = JSON.parse(store()?.getItem(META_KEY) ?? "null");
      if (typeof raw === "object" && raw !== null) {
        const { baseSavedAt, dirty } = raw as Record<string, unknown>;
        return { baseSavedAt: typeof baseSavedAt === "string" ? baseSavedAt : null, dirty: dirty === true };
      }
    } catch {
      /* fall through */
    }
    return { baseSavedAt: null, dirty: false };
  },
  write(meta) {
    store()?.setItem(META_KEY, JSON.stringify(meta));
  },
};

/** The secret is made once, kept while you set up the sheet, and becomes the saved key on connect. */
export function draftKey(): string {
  const s = store();
  const existing = s?.getItem(DRAFT_KEY);
  if (existing) return existing;
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  const key = Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 28);
  s?.setItem(DRAFT_KEY, key);
  return key;
}
