import { useState, type ChangeEvent, type Dispatch, type FormEvent } from "react";
import type { Action, AppState, DateKey, Frequency, PeriodStart } from "../domain/types";
import { clampDate, listPeriods, nextPeriodStart, periodLabel, periodStartOf, prevPeriodStart } from "../domain/periods";
import { habitsFor, isChecked, isComplete, percent, progressIn } from "../domain/select";
import { newHabitId } from "../domain/habits";
import { MAX_GRACE_PER_MONTH, MAX_HABIT_NAME_LENGTH } from "../domain/config";
import { dailyStreaks } from "../domain/stats";
import { doneToday, dueNow } from "../domain/todos";
import { heartBurst } from "../fx/confetti";
import { sfx } from "../fx/sound";
import { AffirmationCard } from "./AffirmationCard";
import { AddTodo, TodoRows } from "./TodoList";
import { Mascot, type Mood } from "./Mascot";
import { daysInactive, nextUp, streakAtRisk } from "../domain/insights";
import { useHour } from "../state/hooks";

interface Props {
  readonly frequency: Frequency;
  readonly state: AppState;
  readonly today: DateKey;
  readonly dispatch: Dispatch<Action>;
}

const NOUN: Record<Frequency, string> = { daily: "day", weekly: "week", biweekly: "2 weeks", monthly: "month" };

export function PeriodTab({ frequency, state, today, dispatch }: Props) {
  const { range } = state;
  const first = listPeriods(frequency, range)[0];
  const last = periodStartOf(frequency, range.end, range);
  const current = periodStartOf(frequency, clampDate(today, range), range);
  const [period, setPeriod] = useState<PeriodStart>(current);
  const [name, setName] = useState("");

  if (first === undefined) return null;
  const habits = habitsFor(state, frequency, period);
  const progress = progressIn(state, frequency, period);
  const pct = percent(progress);
  const isFuture = period > today;
  const allDone = isComplete(progress);

  const tick = (habitId: (typeof habits)[number]["id"], done: boolean) => (event: ChangeEvent<HTMLInputElement>) => {
    if (!done) {
      const rect = event.currentTarget.parentElement?.getBoundingClientRect();
      if (rect) heartBurst(rect.left + 20, rect.top + 10);
      sfx.tap();
    } else sfx.untap();
    dispatch({ type: "toggle", habitId, period, today });
  };

  const add = (event: FormEvent) => {
    event.preventDefault();
    dispatch({ type: "addHabit", id: newHabitId(), name, frequency, today });
    setName("");
  };

  return (
    <section className="card" aria-label={`${frequency} habits`}>
      <div className="nav">
        <button className="round" disabled={period <= first} onClick={() => setPeriod(prevPeriodStart(frequency, period, range))} aria-label={`Previous ${NOUN[frequency]}`}>‹</button>
        <div className="title">
          <h2>{periodLabel(frequency, period)}</h2>
          {period !== current && (
            <button className="link" onClick={() => setPeriod(current)}>jump to this {NOUN[frequency]}</button>
          )}
        </div>
        <button className="round" disabled={period >= last} onClick={() => setPeriod(nextPeriodStart(frequency, period))} aria-label={`Next ${NOUN[frequency]}`}>›</button>
      </div>

      {frequency === "daily" && <DailyHeader state={state} period={period} today={today} dispatch={dispatch} />}

      <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct ?? 0}>
        <span style={{ width: `${pct ?? 0}%` }} />
      </div>
      <div className="progress-line">
        <p className="muted">{progress.total === 0 ? "No habits for this period." : `${progress.done} of ${progress.total} done${allDone ? " 🎉" : ""}`}</p>
        {!isFuture && progress.total > 0 && (
          <button
            className="all"
            onClick={() => {
              if (!allDone) sfx.fullDay();
              dispatch({ type: "setAll", frequency, period, done: !allDone, today });
            }}
          >
            {allDone ? "↩️ Undo all" : "✨ Done all"}
          </button>
        )}
      </div>

      <ul className="habits">
        {habits.map((habit) => {
          const done = isChecked(state, habit.id, period);
          return (
            <li key={habit.id} className={done ? "habit done" : "habit"}>
              <label>
                <input type="checkbox" checked={done} disabled={isFuture} onChange={tick(habit.id, done)} />
                <span className="box" aria-hidden="true">{done ? "💗" : ""}</span>
                <span className="name">{habit.name}</span>
              </label>
              <button className="x" aria-label={`Remove ${habit.name}`} onClick={() => dispatch({ type: "archiveHabit", habitId: habit.id, today })}>✕</button>
            </li>
          );
        })}
      </ul>
      {isFuture && <p className="muted">This {NOUN[frequency]} hasn't started yet.</p>}

      {frequency === "daily" && period === today && <DailyTodos state={state} today={today} dispatch={dispatch} />}

      <form className="add" onSubmit={add}>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_HABIT_NAME_LENGTH} placeholder={`New ${frequency} habit…`} aria-label={`New ${frequency} habit`} />
        <button type="submit" disabled={name.trim() === ""}>Add</button>
      </form>
    </section>
  );
}

/** Bunny, affirmation and grace-day controls for one day. */
function DailyHeader({ state, period, today, dispatch }: { readonly state: AppState; readonly period: PeriodStart; readonly today: DateKey; readonly dispatch: Dispatch<Action> }) {
  const progress = progressIn(state, "daily", period);
  const streak = dailyStreaks(state, today).current;
  const mood: Mood = isComplete(progress) ? (streak >= 7 ? "crown" : "cheer") : progress.done === 0 ? "sleep" : "happy";
  const line =
    mood === "sleep" ? "Wake me up with your first tick!" : mood === "happy" ? `${progress.total - progress.done} to go, you've got this!` : "All done. I'm so proud of you!";

  const month = period.slice(0, 7);
  const used = state.grace.filter((g) => g.slice(0, 7) === month).length;
  const left = MAX_GRACE_PER_MONTH - used;
  const inGrace = state.grace.includes(period);

  const isToday = period === today;
  const hour = useHour();
  const risk = isToday ? streakAtRisk(state, today, hour) : null;
  const away = isToday && progress.done === 0 ? daysInactive(state, today) : null;
  const next = isToday ? nextUp(state, today) : null;

  return (
    <>
      <div className="nextup">
        <Mascot mood={mood} />
        <p>{line}</p>
      </div>
      {away !== null && away >= 3 && (
        <p className="note welcome">💖 Welcome back! A fresh start today. Just tick one thing and we're rolling.</p>
      )}
      {risk !== null && (
        <p className="note risk" role="status">
          🔥 Your {risk.streak}-day streak is on the line tonight: {risk.left} to go. You've got this, or use a grace day below.
        </p>
      )}
      {next !== null && (
        <button
          className="tiny"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            heartBurst(rect.left + 24, rect.top + 12);
            sfx.tap();
            dispatch({ type: "toggle", habitId: next.id, period, today });
          }}
        >
          ✓ Just do one: <b>{next.name}</b>
        </button>
      )}
      <AffirmationCard state={state} date={period} today={today} dispatch={dispatch} />
      {inGrace ? (
        <p className="grace on">
          🛡️ Grace day: your streak is protected.{" "}
          <button className="link" onClick={() => dispatch({ type: "removeGrace", date: period })}>take it back</button>
        </p>
      ) : (
        period <= today &&
        !isComplete(progress) &&
        left > 0 && (
          <p className="grace">
            <button
              className="link"
              onClick={() => {
                sfx.grace();
                dispatch({ type: "useGrace", date: period, today });
              }}
            >
              🛡️ Use a grace day
            </button>{" "}
            <small>({left} left this month. Skips this day without breaking your streak.)</small>
          </p>
        )
      )}
    </>
  );
}

function DailyTodos({ state, today, dispatch }: Pick<Props, "state" | "today" | "dispatch">) {
  const todos = [...dueNow(state.todos, today), ...doneToday(state.todos, today)];
  return (
    <div className="todos-today">
      <h3>To-do today</h3>
      {todos.length === 0 && <p className="muted">Nothing due today. 🎀</p>}
      <TodoRows todos={todos} today={today} dispatch={dispatch} />
      <AddTodo today={today} dispatch={dispatch} defaultDue={today} />
    </div>
  );
}
