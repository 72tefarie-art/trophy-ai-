import { useState, type Dispatch, type FormEvent } from "react";
import type { Action, AffirmationSlot, AppState, DateKey } from "../domain/types";
import { affirmationFor, SLOTS } from "../domain/affirmations";
import { MAX_AFFIRMATION_LENGTH } from "../domain/config";
import { useSlot } from "../state/hooks";

interface Props {
  readonly state: AppState;
  /** The day being viewed. */
  readonly date: DateKey;
  readonly today: DateKey;
  readonly dispatch: Dispatch<Action>;
}

const EMOJI: Record<AffirmationSlot, string> = { morning: "🌅", midday: "☀️", night: "🌙" };

export function AffirmationCard({ state, date, today, dispatch }: Props) {
  const nowSlot = useSlot();
  // Viewing today: follow the clock until you pick a different part of the day. Other days start at morning.
  const [picked, setPicked] = useState<AffirmationSlot | null>(null);
  const slot = picked ?? (date === today ? nowSlot : "morning");
  const [draft, setDraft] = useState("");

  const add = (event: FormEvent) => {
    event.preventDefault();
    dispatch({ type: "addAffirmation", text: draft });
    setDraft("");
  };

  return (
    <section className="affirm" aria-label="Affirmation">
      <div className="slots" role="tablist" aria-label="Part of the day">
        {SLOTS.map((s) => (
          <button key={s} role="tab" aria-selected={slot === s} className={slot === s ? "slot on" : "slot"} onClick={() => setPicked(s)}>
            {EMOJI[s]} {s}
          </button>
        ))}
      </div>
      <blockquote>{affirmationFor(state, date, slot)}</blockquote>

      <details>
        <summary>✏️ My own affirmations ({state.affirmations.length})</summary>
        <p className="muted">Yours are mixed in with the built-in ones for every part of the day.</p>
        <ul className="mine">
          {state.affirmations.map((text) => (
            <li key={text}>
              <span>{text}</span>
              <button className="x" aria-label={`Remove affirmation: ${text}`} onClick={() => dispatch({ type: "removeAffirmation", text })}>✕</button>
            </li>
          ))}
        </ul>
        <form className="add" onSubmit={add}>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={MAX_AFFIRMATION_LENGTH} placeholder="I am…" aria-label="New affirmation" />
          <button type="submit" disabled={draft.trim() === ""}>Add</button>
        </form>
      </details>
    </section>
  );
}
