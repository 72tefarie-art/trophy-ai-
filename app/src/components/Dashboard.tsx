import type { AppState, DateKey } from "../domain/types";
import { computeStats } from "../domain/stats";
import { percent } from "../domain/select";
import { shortDate } from "../domain/periods";
import { useState } from "react";
import { hardestHabit, shareText, weekdayRates } from "../domain/insights";
import { computeXp, levelFor, rankFor } from "../domain/xp";

interface Props {
  readonly state: AppState;
  readonly today: DateKey;
}

const pctText = (value: number | null): string => (value === null ? "–" : `${value}%`);

export function Dashboard({ state, today }: Props) {
  const stats = computeStats(state, today);
  const [shareMessage, setShareMessage] = useState("");
  const weekdays = weekdayRates(state, today);
  const hardest = hardestHabit(state, today);
  const best = weekdays.filter((w) => w.percent !== null).sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0))[0];

  const share = async () => {
    const level = levelFor(computeXp(state, today)).level;
    const text = shareText(stats.streaks.current, rankFor(level).name, level);
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setShareMessage("Copied! Paste it anywhere 💖");
      }
    } catch {
      /* the share sheet was closed: nothing to do */
    }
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

      {stats.streaks.current > 0 && (
        <p>
          <button className="primary" onClick={() => void share()}>📤 Share my {stats.streaks.current}-day streak</button>{" "}
          {shareMessage !== "" && <small role="status">{shareMessage}</small>}
        </p>
      )}

      <h3>Insights</h3>
      {best === undefined ? (
        <p className="muted">Insights show up after a few days of ticking.</p>
      ) : (
        <>
          <p className="muted">
            Your strongest day is <b>{best.label}</b> ({best.percent}%).
            {hardest !== null && <> The one you skip most is <b>{hardest.habit.name}</b> ({hardest.percent}%), so that's the one to make easier.</>}
          </p>
          <div className="weekdays" aria-label="Completion by weekday">
            {weekdays.map((w) => (
              <div key={w.label} className="wd">
                <div className="col"><span style={{ height: `${w.percent ?? 0}%` }} /></div>
                <small>{w.label}</small>
              </div>
            ))}
          </div>
        </>
      )}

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
    </section>
  );
}
