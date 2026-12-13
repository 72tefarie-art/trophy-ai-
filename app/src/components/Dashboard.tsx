import { useRef, useState, type Dispatch } from "react";
import type { Action, AppState, DateKey } from "../domain/types";
import { computeStats } from "../domain/stats";
import { percent } from "../domain/select";
import { asDateKey, isDateKey, shortDate } from "../domain/periods";
import { isValidRange } from "../domain/reducer";
import { parseJson, serializeState } from "../state/storage";

interface Props {
  readonly state: AppState;
  readonly today: DateKey;
  readonly dispatch: Dispatch<Action>;
}

const pctText = (value: number | null): string => (value === null ? "–" : `${value}%`);

export function Dashboard({ state, today, dispatch }: Props) {
  const stats = computeStats(state, today);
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
    link.download = `habits-${today}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importJson = async (file: File) => {
    const parsed = parseJson(await file.text());
    if (!parsed) return setMessage("That file isn't a valid habits export.");
    dispatch({ type: "replaceState", state: parsed });
    setStart(parsed.range.start);
    setEnd(parsed.range.end);
    setMessage("Imported ✓");
  };

  return (
    <section className="card" aria-label="Dashboard">
      <div className="stats">
        <div className="stat"><b>{pctText(percent(stats.overallSoFar))}</b><span>done so far</span></div>
        <div className="stat"><b>🔥 {stats.streaks.current}</b><span>day streak</span></div>
        <div className="stat"><b>🏆 {stats.streaks.best}</b><span>best streak</span></div>
        <div className="stat"><b>{pctText(percent(stats.overall))}</b><span>of whole range</span></div>
        <div className="stat"><b>✅ {state.todos.filter((t) => t.doneAt !== null).length}</b><span>to-dos finished</span></div>
        <div className="stat"><b>{state.todos.filter((t) => t.doneAt === null).length}</b><span>to-dos open</span></div>
      </div>

      <h3>By frequency</h3>
      {stats.byFrequency.map(({ frequency, soFar, total }) => (
        <div key={frequency} className="row">
          <span className="label cap">{frequency}</span>
          <div className="bar"><span style={{ width: `${percent(soFar) ?? 0}%` }} /></div>
          <span className="value">{pctText(percent(soFar))}</span>
          <span className="sub">{soFar.done}/{soFar.total} · {total.total} total</span>
        </div>
      ))}

      <h3>By habit</h3>
      {stats.habits.map(({ habit, soFar, percent: p }) => (
        <div key={habit.id} className="row">
          <span className="label">{habit.name}{habit.archivedAt !== null ? " (removed)" : ""}</span>
          <div className="bar"><span style={{ width: `${p ?? 0}%` }} /></div>
          <span className="value">{pctText(p)}</span>
          <span className="sub">{soFar.done}/{soFar.total}</span>
        </div>
      ))}

      <h3>Every day</h3>
      <div className="heat" aria-label="Daily completion heatmap">
        {stats.heatmap.map(({ date, percent: p, future }) => (
          <i key={date} title={`${shortDate(date)}: ${pctText(p)}`} className={future ? "future" : `lvl${p === null ? 0 : Math.ceil(p / 25)}`} />
        ))}
      </div>

      <h3>Tracking range</h3>
      <div className="range">
        <label>From <input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <label>To <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
        <button onClick={saveRange}>Save range</button>
      </div>

      <h3>Backup</h3>
      <div className="range">
        <button onClick={exportJson}>Export JSON</button>
        <button onClick={() => fileRef.current?.click()}>Import JSON</button>
        <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importJson(f); e.target.value = ""; }} />
      </div>
      {message !== "" && <p className="muted" role="status">{message}</p>}
    </section>
  );
}
