import type { AppState } from "../domain/types";
import type { RemoteClient } from "./client";

export type SyncStatus = "idle" | "syncing" | "offline" | "error" | "conflict";

/** What this device remembers about the sheet between visits. */
export interface SyncMeta {
  /** The sheet version this device last loaded or saved. */
  readonly baseSavedAt: string | null;
  /** This device has changes the sheet hasn't seen yet. */
  readonly dirty: boolean;
}

export interface MetaStore {
  read(): SyncMeta;
  write(meta: SyncMeta): void;
}

export interface SyncSnapshot {
  readonly status: SyncStatus;
  readonly message: string;
  /** Set when both this device and the sheet changed. The user decides which one wins. */
  readonly conflict: { readonly savedAt: string; readonly state: AppState } | null;
  readonly lastSyncedAt: string | null;
}

export interface EngineDeps {
  readonly client: RemoteClient;
  readonly meta: MetaStore;
  readonly getState: () => AppState;
  /** Replace the app's data with the sheet's. */
  readonly adopt: (state: AppState) => void;
  readonly now: () => string;
  readonly onChange: (snapshot: SyncSnapshot) => void;
}

/**
 * Keeps this device and the sheet in step. It never overwrites changes silently:
 *  - sheet newer, nothing unsaved here  -> take the sheet's data
 *  - this device newer, sheet unchanged -> save to the sheet
 *  - both changed                       -> stop and ask
 * Network failures just leave the changes marked "unsaved" until the next try.
 */
export class SyncEngine {
  private snapshot: SyncSnapshot;
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly deps: EngineDeps) {
    this.snapshot = { status: "idle", message: "", conflict: null, lastSyncedAt: null };
  }

  private set(patch: Partial<SyncSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    this.deps.onChange(this.snapshot);
  }

  private serial(task: () => Promise<void>): Promise<void> {
    const next = this.queue.then(task, task);
    this.queue = next.catch(() => undefined);
    return next;
  }

  /** Call whenever the user changes something. */
  markDirty(): void {
    const meta = this.deps.meta.read();
    if (!meta.dirty) this.deps.meta.write({ ...meta, dirty: true });
  }

  pull(): Promise<void> {
    return this.serial(async () => {
      if (this.snapshot.conflict) return; // waiting for the user
      this.set({ status: "syncing", message: "" });
      const remote = await this.deps.client.load();
      if (remote.kind === "error") return this.fail(remote);
      const meta = this.deps.meta.read();
      if (remote.kind === "empty") return this.send(false);
      if (remote.savedAt === meta.baseSavedAt) return meta.dirty ? this.send(false) : this.done(remote.savedAt);
      if (!meta.dirty) {
        this.deps.adopt(remote.state);
        this.deps.meta.write({ baseSavedAt: remote.savedAt, dirty: false });
        return this.done(remote.savedAt, "Loaded the latest from your sheet.");
      }
      this.set({ status: "conflict", message: "", conflict: { savedAt: remote.savedAt, state: remote.state } });
    });
  }

  push(): Promise<void> {
    return this.serial(async () => {
      if (this.snapshot.conflict) return;
      this.set({ status: "syncing", message: "" });
      return this.send(false);
    });
  }

  /** Conflict choice: take the sheet's data and drop this device's unsaved changes. */
  useSheet(): Promise<void> {
    return this.serial(async () => {
      const { conflict } = this.snapshot;
      if (!conflict) return;
      this.deps.adopt(conflict.state);
      this.deps.meta.write({ baseSavedAt: conflict.savedAt, dirty: false });
      this.set({ conflict: null });
      this.done(conflict.savedAt, "Loaded the sheet's version.");
    });
  }

  /** Conflict choice: overwrite the sheet with this device's data. */
  keepThisDevice(): Promise<void> {
    return this.serial(async () => {
      const { conflict } = this.snapshot;
      if (!conflict) return;
      this.deps.meta.write({ baseSavedAt: conflict.savedAt, dirty: true });
      this.set({ conflict: null, status: "syncing" });
      return this.send(true);
    });
  }

  private async send(force: boolean): Promise<void> {
    const sent = this.deps.getState();
    const base = this.deps.meta.read().baseSavedAt;
    const result = await this.deps.client.save(base, sent, this.deps.now(), force);
    if (result.kind === "error") return this.fail(result);
    if (result.kind === "conflict") {
      this.set({ status: "conflict", message: "", conflict: { savedAt: result.savedAt, state: result.state } });
      return;
    }
    // If the user ticked something while we were saving, that newer change still needs to go.
    this.deps.meta.write({ baseSavedAt: result.savedAt, dirty: this.deps.getState() !== sent });
    this.done(result.savedAt, "Saved to your sheet.");
  }

  private done(savedAt: string, message = ""): void {
    this.set({ status: "idle", message, lastSyncedAt: savedAt });
  }

  private fail(error: { message: string; offline: boolean }): void {
    this.set({ status: error.offline ? "offline" : "error", message: error.offline ? "Offline. Your changes are safe here and will sync when you're back." : error.message });
  }
}
