import { useState } from "react";
import type { Frequency } from "../domain/types";
import { FREQUENCIES } from "../domain/types";
import { useAppState, useToday } from "../state/hooks";
import { useCelebrations } from "../state/celebrate";
import { useSync } from "../state/useSync";
import { shortDate } from "../domain/periods";
import { isMuted, setMuted } from "../fx/sound";
import { PeriodTab } from "./PeriodTab";
import { Dashboard } from "./Dashboard";
import { TodoTab } from "./TodoTab";
import { Settings } from "./Settings";
import { Hud } from "./Hud";

type Tab = Frequency | "todo" | "dashboard" | "settings";
const TABS: readonly { readonly id: Tab; readonly label: string }[] = [
  ...FREQUENCIES.map((f) => ({ id: f, label: f[0]!.toUpperCase() + f.slice(1) })),
  { id: "todo", label: "To-do" },
  { id: "dashboard", label: "Dashboard" },
  { id: "settings", label: "Settings" },
];

export function App() {
  const { state, dispatch, saved, lastAction } = useAppState();
  const today = useToday();
  const message = useCelebrations(state, today, lastAction);
  const sync = useSync(state, dispatch);
  const { conflict, status } = sync.snapshot;
  const [tab, setTab] = useState<Tab>("daily");
  const [muted, setMutedState] = useState(isMuted());

  return (
    <main className="app">
      <header className="hero">
        <button
          className="mute"
          aria-pressed={muted}
          aria-label={muted ? "Turn sound on" : "Turn sound off"}
          onClick={() => {
            setMuted(!muted);
            setMutedState(!muted);
          }}
        >
          {muted ? "🔇" : "🔊"}
        </button>
        <h1>Trophy Glow 💖</h1>
        <p>
          {shortDate(state.range.start)} – {shortDate(state.range.end)}
        </p>
      </header>

      {sync.connected && (
        <p className={`pill ${status}`} role="status">
          ☁️ {status === "syncing" ? "Syncing…" : status === "offline" ? "Offline, will sync later" : status === "error" ? "Sync problem (see Settings)" : status === "conflict" ? "Needs your choice" : "Synced"}
        </p>
      )}
      {conflict !== null && (
        <section className="conflict" role="alertdialog" aria-label="Choose which version to keep">
          <p>
            <b>Your sheet has changes from another device, and so does this one.</b> Which should win?
          </p>
          <div className="range">
            <button onClick={sync.useSheetVersion}>Use the sheet's version</button>
            <button className="ghost" onClick={sync.keepThisDevice}>Keep this device's version</button>
          </div>
          <p className="muted">Either way, you can export a backup first from Settings.</p>
        </section>
      )}

      <Hud state={state} today={today} />

      <nav className="tabs" role="tablist" aria-label="Sections">
        {TABS.map(({ id, label }) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "tab on" : "tab"} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </nav>

      {!saved && <p className="warn">⚠️ Couldn't save to this browser. Use Export in Settings so you don't lose progress.</p>}

      {tab === "dashboard" ? (
        <Dashboard state={state} today={today} />
      ) : tab === "settings" ? (
        <Settings state={state} today={today} dispatch={dispatch} sync={sync} />
      ) : tab === "todo" ? (
        <TodoTab state={state} today={today} dispatch={dispatch} />
      ) : (
        <PeriodTab key={tab} frequency={tab} state={state} today={today} dispatch={dispatch} />
      )}

      {message !== "" && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </main>
  );
}
