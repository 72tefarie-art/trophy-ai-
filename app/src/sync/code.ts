import type { SyncConfig } from "./client";
import { isScriptUrl } from "./client";

const PREFIX = "TGS1.";

/** One string that carries both the web app URL and the secret key, for linking a second phone. */
export const encodeConnection = (config: SyncConfig): string => PREFIX + btoa(JSON.stringify({ url: config.url, key: config.key }));

export function decodeConnection(text: string): SyncConfig | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith(PREFIX)) return null;
  try {
    const raw: unknown = JSON.parse(atob(trimmed.slice(PREFIX.length)));
    if (typeof raw === "object" && raw !== null) {
      const { url, key } = raw as Record<string, unknown>;
      if (typeof url === "string" && typeof key === "string" && key !== "" && isScriptUrl(url)) return { url, key };
    }
  } catch {
    /* not valid */
  }
  return null;
}
