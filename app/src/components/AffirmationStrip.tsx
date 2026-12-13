import { useState, type Dispatch } from "react";
import type { Action, AppState, DateKey } from "../domain/types";
import { affirmationFor } from "../domain/affirmations";
import { useSlot } from "../state/hooks";
import { AffirmationCard } from "./AffirmationCard";

interface Props {
  readonly state: AppState;
  readonly date: DateKey;
  readonly today: DateKey;
  readonly dispatch: Dispatch<Action>;
}

/** One quiet line with today's affirmation. Tap it to open the full card (other parts of the day, your own). */
export function AffirmationStrip({ state, date, today, dispatch }: Props) {
  const slot = useSlot();
  const [open, setOpen] = useState(false);

  if (open) {
    return (
      <div className="strip-open">
        <AffirmationCard state={state} date={date} today={today} dispatch={dispatch} />
        <button className="link" onClick={() => setOpen(false)}>Hide ▴</button>
      </div>
    );
  }
  return (
    <button className="strip" aria-expanded={false} onClick={() => setOpen(true)}>
      <span className="quote">💬 {affirmationFor(state, date, date === today ? slot : "morning")}</span>
      <span aria-hidden="true">▾</span>
    </button>
  );
}
