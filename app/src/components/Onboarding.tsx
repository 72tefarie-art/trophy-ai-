import { useState, type Dispatch, type FormEvent } from "react";
import type { Action, AppState, DateKey, Frequency } from "../domain/types";
import { FREQUENCIES } from "../domain/types";
import { newHabitId, STARTER_HABITS } from "../domain/habits";
import { buildOnboardedState, type PickedHabit } from "../domain/onboarding";
import { MAX_HABIT_NAME_LENGTH } from "../domain/config";

interface Props {
  readonly state: AppState;
  readonly today: DateKey;
  readonly dispatch: Dispatch<Action>;
  /** Called when the first-run screen is finished or skipped. `toSync` opens the sync settings. */
  readonly onFinish: (toSync: boolean) => void;
}

const LABEL: Record<Frequency, string> = { daily: "Every day", weekly: "Every week", biweekly: "Every 2 weeks", monthly: "Every month" };
const keyOf = (h: PickedHabit): string => `${h.frequency}|${h.name}`;

/** First run: pick the habits you want, or add your own. Nothing is typed unless you want to. */
export function Onboarding({ state, today, dispatch, onFinish }: Props) {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set(STARTER_HABITS.map(keyOf)));
  const [custom, setCustom] = useState<readonly PickedHabit[]>([]);
  const [name, setName] = useState("");
  const [frequency, setFrequency] = useState<Frequency>("daily");

  const picked: PickedHabit[] = [...STARTER_HABITS.filter((h) => chosen.has(keyOf(h))), ...custom];

  const toggle = (habit: PickedHabit) =>
    setChosen((current) => {
      const next = new Set(current);
      if (!next.delete(keyOf(habit))) next.add(keyOf(habit));
      return next;
    });

  const addCustom = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() === "") return;
    setCustom((c) => [...c, { name: name.trim(), frequency }]);
    setName("");
  };

  const begin = (habits: readonly PickedHabit[]) => {
    dispatch({ type: "replaceState", state: buildOnboardedState(state, habits, today, newHabitId) });
    onFinish(false);
  };
  const start = () => begin(picked);

  return (
    <div className="onboard" role="dialog" aria-modal="true" aria-label="Welcome">
      <div className="onboard-card">
        <h1>Welcome to Trophy Glow 💖</h1>
        <p className="muted">Pick what you want to track. Tap to switch things off, and add your own. You can change all of this later.</p>

        {FREQUENCIES.map((f) => {
          const starters = STARTER_HABITS.filter((h) => h.frequency === f);
          const mine = custom.filter((h) => h.frequency === f);
          if (starters.length + mine.length === 0) return null;
          return (
            <div key={f} className="group">
              <h4>{LABEL[f]}</h4>
              <div className="chips">
                {starters.map((h) => (
                  <button key={keyOf(h)} className={chosen.has(keyOf(h)) ? "chip on" : "chip"} aria-pressed={chosen.has(keyOf(h))} onClick={() => toggle(h)}>
                    {chosen.has(keyOf(h)) ? "💗 " : ""}{h.name}
                  </button>
                ))}
                {mine.map((h, i) => (
                  <button key={`${keyOf(h)}-${i}`} className="chip on" aria-label={`Remove ${h.name}`} onClick={() => setCustom((c) => c.filter((x) => x !== h))}>
                    ✨ {h.name} ✕
                  </button>
                ))}
              </div>
            </div>
          );
        })}

        <form className="formbox" onSubmit={addCustom} aria-label="Add your own habit">
          <h4>＋ Add your own</h4>
          <div className="add">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_HABIT_NAME_LENGTH} placeholder="e.g. Read 10 pages" aria-label="Your own habit" />
            <select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)} aria-label="How often">
              {FREQUENCIES.map((f) => <option key={f} value={f}>{LABEL[f]}</option>)}
            </select>
            <button type="submit" disabled={name.trim() === ""}>Add</button>
          </div>
        </form>

        <button className="primary big" disabled={picked.length === 0} onClick={start}>
          Start my glow-up ✨ ({picked.length})
        </button>
        <p className="muted">
          <button className="link" onClick={() => begin(STARTER_HABITS)}>Skip, use the starter set</button>
          {" · "}
          <button className="link" onClick={() => onFinish(true)}>I already use this on another phone</button>
        </p>
      </div>
    </div>
  );
}
