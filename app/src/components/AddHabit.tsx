import { useState, type Dispatch, type FormEvent } from "react";
import type { Action, DateKey, DayPart, Frequency } from "../domain/types";
import { newHabitId } from "../domain/habits";
import { MAX_HABIT_NAME_LENGTH } from "../domain/config";

interface Props {
  readonly frequency: Frequency;
  readonly part?: DayPart;
  readonly today: DateKey;
  readonly dispatch: Dispatch<Action>;
}

/** A labeled button that opens a small "New habit" form. */
export function AddHabit({ frequency, part, today, dispatch }: Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  if (!open) {
    return (
      <button className="adder" onClick={() => setOpen(true)}>{part === "night" ? "＋ Add to Night Glow" : part === "morning" ? "＋ Add to Morning Glow" : `＋ New ${frequency} habit`}</button>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    dispatch({ type: "addHabit", id: newHabitId(), name, frequency, today, ...(part ? { part } : {}) });
    setName("");
    setOpen(false);
  };

  return (
    <form className="formbox" onSubmit={submit} aria-label={`New ${frequency} habit`}>
      <h4>New {frequency} habit</h4>
      <div className="add">
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_HABIT_NAME_LENGTH} placeholder="e.g. Stretch for 5 minutes" aria-label={`New ${frequency} habit name`} />
        <button type="submit" disabled={name.trim() === ""}>Add</button>
      </div>
      <button type="button" className="link" onClick={() => { setOpen(false); setName(""); }}>Cancel</button>
    </form>
  );
}
