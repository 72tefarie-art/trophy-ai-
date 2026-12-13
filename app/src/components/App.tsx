import { useCallback, useState } from "react";
import type { Frequency } from "../domain/types";
import { useAppState, useToday } from "../state/hooks";
import { useCelebrations } from "../state/celebrate";
import { useSync } from "../state/useSync";
import { isMuted, setMuted } from "../fx/sound";
import { createDefaultState } from "../domain/habits";
import { isOnboarded, markOnboarded } from "../state/onboardingFlag";
import { serializeState } from "../state/storage";
import { PeriodTab } from "./PeriodTab";
import { Dashboard } from "./Dashboard";
import { TodoTab } from "./TodoTab";
import { Settings } from "./Settings";
import { Hud } from "./Hud";
import { AffirmationCard } from "./AffirmationCard";
import { Sparkles } from "./Sparkles";
import { Onboarding } from "./Onboarding";
import { UndoToast, type PendingUndo } from "./UndoToast";
import type { Undoable } from "./Undo";

type Section = "today" | "plan" | "more";
type PlanView = Exclude<Frequency, "daily">;
type MoreView = "todo" | "affirm" | "stats" | "settings";

const NAV: readonly { readonly id: Section; readonly icon: string; readonly label: string }[] = [
  { id: "today", icon: "🌸", label: "Today" },
  { id: "plan", icon: "📅", label: "Plan" },
  { id: "more", icon: "⚙️", label: "More" },
];
const PLAN: readonly { readonly id: PlanView; readonly label: string }[] = [
  { id: "weekly", label: "Weekly" },
  { id: "biweekly", label: "Every 2 weeks" },
  { id: "monthly", label: "Monthly" },
];
const MORE: readonly { readonly id: MoreView; readonly label: string }[] = [
  { id: "todo", label: "✅ To-do" },
  { id: "affirm", label: "💬 Affirm" },
  { id: "stats", label: "📊 Stats" },
  { id: "settings", label: "⚙️ Setup" },
];

function Segmented<T extends string>({ label, items, value, onChange }: { readonly label: string; readonly items: readonly { readonly id: T; readonly label: string }[]; readonly value: T; readonly onChange: (id: T) => void }) {
  return (
    <div className="seg" role="tablist" aria-label={label}>
      {items.map((item) => (
        <button key={item.id} role="tab" aria-selected={value === item.id} className={value === item.id ? "on" : ""} onClick={() => onChange(item.id)}>
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function App() {
  const { state, dispatch, saved, lastAction } = useAppState();
  const today = useToday();
  const message = useCelebrations(state, today, lastAction);
  const sync = useSync(state, dispatch);
  const { conflict, status } = sync.snapshot;

  const [section, setSection] = useState<Section>("today");
  const [plan, setPlan] = useState<PlanView>("weekly");
  const [more, setMore] = useState<MoreView>("todo");
  const [muted, setMutedState] = useState(isMuted());

  // First run: only for a brand-new, untouched app. Anyone with existing data just skips it.
  const [welcome, setWelcome] = useState(() => {
    if (isOnboarded()) return false;
    const fresh = serializeState(state) === serializeState(createDefaultState());
    if (!fresh) markOnboarded();
    return fresh;
  });
  const finishWelcome = (toSync: boolean) => {
    markOnboarded();
    setWelcome(false);
    if (toSync) {
      setSection("more");
      setMore("settings");
    }
  };

  const [undo, setUndo] = useState<PendingUndo | null>(null);
  const onUndo: Undoable = useCallback((label, run) => setUndo({ id: Date.now(), label, run }), []);
  const clearUndo = useCallback(() => setUndo(null), []);

  return (
    <main className="app">
      <Sparkles />
      {welcome && <Onboarding state={state} today={today} dispatch={dispatch} onFinish={finishWelcome} />}

      <header className="hero">
        <h1 className="gtitle">💖&nbsp;Trophy Beauty Tracker&nbsp;💖</h1>
        <p className="sub">your daily glow-up game ✨</p>
      </header>

      {sync.connected && (
        <p className={`pill ${status}`} role="status">
          ☁️ {status === "syncing" ? "Syncing…" : status === "offline" ? "Offline, will sync later" : status === "error" ? "Sync problem (see More → Settings)" : status === "conflict" ? "Needs your choice" : "Synced"}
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
          <p className="muted">Either way, you can export a backup first from More → Settings.</p>
        </section>
      )}
      {!saved && <p className="warn">⚠️ Couldn't save to this browser. Use Export in More → Settings so you don't lose progress.</p>}

      {section === "today" && (
        <>
          <div className="hudrow">
            <Hud state={state} today={today} />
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
          </div>
          <PeriodTab key={`daily-${state.range.start}`} frequency="daily" state={state} today={today} dispatch={dispatch} onUndo={onUndo} />
        </>
      )}

      {section === "plan" && (
        <>
          <Segmented label="Plan" items={PLAN} value={plan} onChange={setPlan} />
          <PeriodTab key={`${plan}-${state.range.start}`} frequency={plan} state={state} today={today} dispatch={dispatch} onUndo={onUndo} />
        </>
      )}

      {section === "more" && (
        <>
          <Segmented label="More" items={MORE} value={more} onChange={setMore} />
          {more === "todo" && <TodoTab state={state} today={today} dispatch={dispatch} onUndo={onUndo} />}
          {more === "affirm" && (
            <section className="card">
              <AffirmationCard state={state} date={today} today={today} dispatch={dispatch} />
            </section>
          )}
          {more === "stats" && <Dashboard state={state} today={today} />}
          {more === "settings" && <Settings state={state} today={today} dispatch={dispatch} sync={sync} />}
        </>
      )}

      {message !== "" && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
      <UndoToast pending={undo} onDone={clearUndo} />

      <nav className="bottom-nav" aria-label="Main">
        {NAV.map(({ id, icon, label }) => (
          <button key={id} aria-current={section === id ? "page" : undefined} className={section === id ? "on" : ""} onClick={() => setSection(id)}>
            <span aria-hidden="true">{icon}</span>
            {label}
          </button>
        ))}
      </nav>
    </main>
  );
}
