import { useState } from "react";
import type { Frequency } from "../domain/types";
import { FREQUENCIES } from "../domain/types";
import { useAppState, useToday } from "../state/hooks";
import { shortDate } from "../domain/periods";
import { PeriodTab } from "./PeriodTab";
import { Dashboard } from "./Dashboard";
import { TodoTab } from "./TodoTab";

type Tab = Frequency | "todo" | "dashboard";
const TABS: readonly { readonly id: Tab; readonly label: string }[] = [
  ...FREQUENCIES.map((f) => ({ id: f, label: f[0]!.toUpperCase() + f.slice(1) })),
  { id: "todo", label: "To-do" },
  { id: "dashboard", label: "Dashboard" },
];

export function App() {
  const { state, dispatch, saved } = useAppState();
  const today = useToday();
  const [tab, setTab] = useState<Tab>("daily");

  return (
    <main className="app">
      <header className="hero">
        <h1>Habit Tracker 💖</h1>
        <p>
          {shortDate(state.range.start)} – {shortDate(state.range.end)}
        </p>
        <a className="back" href="../">← back to the glow-up game</a>
      </header>

      <nav className="tabs" role="tablist" aria-label="Habit frequency">
        {TABS.map(({ id, label }) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "tab on" : "tab"} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </nav>

      {!saved && <p className="warn">⚠️ Couldn't save to this browser. Use Export on the Dashboard so you don't lose progress.</p>}

      {tab === "dashboard" ? (
        <Dashboard state={state} today={today} dispatch={dispatch} />
      ) : tab === "todo" ? (
        <TodoTab state={state} today={today} dispatch={dispatch} />
      ) : (
        <PeriodTab key={tab} frequency={tab} state={state} today={today} dispatch={dispatch} />
      )}
    </main>
  );
}
