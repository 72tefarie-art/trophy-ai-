import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch } from "react";
import type { Action, AppState } from "../domain/types";
import { createDefaultState } from "../domain/habits";
import { createClient, isScriptUrl, newStamp, type SyncConfig } from "../sync/client";
import { SyncEngine, type SyncSnapshot } from "../sync/engine";
import { clearSync, draftKey, metaStore, readConfig, writeConfig } from "../sync/storage";
import { serializeState } from "./storage";
import { encodeConnection } from "../sync/code";

const IDLE: SyncSnapshot = { status: "idle", message: "", conflict: null, lastSyncedAt: null };
const SAVE_DELAY_MS = 1500;

export interface Sync {
  readonly connected: boolean;
  readonly snapshot: SyncSnapshot;
  /** Returns an error message, or null when connected. */
  /** `key` is only given when linking a second phone; otherwise this phone's own new key is used. */
  connect(url: string, key?: string): string | null;
  /** The web app URL and key, for the optional smart reminders. */
  readonly config: SyncConfig | null;
  /** The code to paste on another phone, or null if not connected. */
  connectionCode(): string | null;
  disconnect(): void;
  syncNow(): void;
  useSheetVersion(): void;
  keepThisDevice(): void;
}

/** Wires the sync engine to the app: pulls on start/focus/online, saves shortly after each change. */
export function useSync(state: AppState, dispatch: Dispatch<Action>): Sync {
  const [config, setConfig] = useState<SyncConfig | null>(readConfig);
  const [snapshot, setSnapshot] = useState<SyncSnapshot>(IDLE);
  const latest = useRef(state);
  const adopted = useRef<AppState | null>(null);
  const previous = useRef(state);
  const timer = useRef<number | undefined>(undefined);
  latest.current = state;

  const engine = useMemo(
    () =>
      config === null
        ? null
        : new SyncEngine({
            client: createClient(config),
            meta: metaStore,
            getState: () => latest.current,
            adopt: (next) => {
              adopted.current = next; // so the change below isn't mistaken for something the user did
              latest.current = next;
              dispatch({ type: "replaceState", state: next });
            },
            now: () => newStamp(),
            onChange: setSnapshot,
          }),
    [config, dispatch],
  );

  useEffect(() => {
    if (!engine) return;
    const pull = () => void engine.pull();
    const onVisible = () => document.visibilityState === "visible" && pull();
    pull();
    window.addEventListener("online", pull);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", pull);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [engine]);

  useEffect(() => {
    if (state === previous.current) return;
    previous.current = state;
    if (!engine || state === adopted.current) return;
    engine.markDirty();
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void engine.push(), SAVE_DELAY_MS);
    return () => window.clearTimeout(timer.current);
  }, [state, engine]);

  const connect = useCallback(
    (url: string, key?: string): string | null => {
      const cleaned = url.trim();
      if (!isScriptUrl(cleaned)) return "That doesn't look like a web app URL. It should start with https://script.google.com/ and end with /exec.";
      const pristine = serializeState(latest.current) === serializeState(createDefaultState());
      // A phone that already has data must not be silently replaced by what's in the sheet.
      metaStore.write({ baseSavedAt: null, dirty: !pristine });
      const next = { url: cleaned, key: key ?? draftKey() };
      writeConfig(next);
      setSnapshot(IDLE);
      setConfig(next);
      return null;
    },
    [],
  );

  const disconnect = useCallback(() => {
    window.clearTimeout(timer.current);
    clearSync();
    setSnapshot(IDLE);
    setConfig(null);
  }, []);

  return {
    connected: config !== null,
    config,
    snapshot,
    connect,
    disconnect,
    connectionCode: () => (config === null ? null : encodeConnection(config)),
    syncNow: () => void engine?.pull(),
    useSheetVersion: () => void engine?.useSheet(),
    keepThisDevice: () => void engine?.keepThisDevice(),
  };
}
