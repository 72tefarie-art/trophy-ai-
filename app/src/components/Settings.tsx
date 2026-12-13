import { useRef, useState, type Dispatch } from "react";
import type { Action, AppState, DateKey } from "../domain/types";
import { asDateKey, isDateKey } from "../domain/periods";
import { isValidRange } from "../domain/reducer";
import { parseJson, serializeState } from "../state/storage";
import type { Sync } from "../state/useSync";
import { Reminders } from "./Reminders";
import { SyncPanel } from "./SyncPanel";

interface Props {
  readonly state: AppState;
  readonly today: DateKey;
  readonly dispatch: Dispatch<Action>;
  readonly sync: Sync;
}

export function Settings({ state, today, dispatch, sync }: Props) {
  const [start, setStart] = useState<string>(state.range.start);
  const [end, setEnd] = useState<string>(state.range.end);
  const [message, setMessage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const saveRange = () => {
    if (!isDateKey(start) || !isDateKey(end)) return setMessage("Enter both dates.");
    const range = { start: asDateKey(start), end: asDateKey(end) };
    if (!isValidRange(range)) return setMessage("Start must be before end, and the range at most about 3 years.");
    dispatch({ type: "setRange", range });
    setMessage("Range updated ✓");
  };

  const exportJson = () => {
    const url = URL.createObjectURL(new Blob([serializeState(state)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `trophy-glow-${today}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importJson = async (file: File) => {
    const parsed = parseJson(await file.text());
    if (!parsed) return setMessage("That file isn't a valid Trophy Glow export.");
    dispatch({ type: "replaceState", state: parsed });
    setStart(parsed.range.start);
    setEnd(parsed.range.end);
    setMessage("Imported ✓");
  };

  return (
    <section className="card" aria-label="Settings">
      <SyncPanel sync={sync} />

      <h3>Tracking range</h3>
      <div className="range">
        <label>From <input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <label>To <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
        <button onClick={saveRange}>Save range</button>
      </div>

      <h3>Backup file</h3>
      <div className="range">
        <button onClick={exportJson}>Export JSON</button>
        <button onClick={() => fileRef.current?.click()}>Import JSON</button>
        <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importJson(f); e.target.value = ""; }} />
      </div>
      {message !== "" && <p className="muted" role="status">{message}</p>}

      <Reminders sync={sync} />
    </section>
  );
}
