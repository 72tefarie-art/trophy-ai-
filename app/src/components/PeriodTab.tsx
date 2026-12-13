import { useState, type ChangeEvent, type Dispatch } from "react";
import type { Action, AppState, DateKey, Frequency, Habit, PeriodStart, Progress } from "../domain/types";
import { clampDate, listPeriods, nextPeriodStart, periodLabel, periodStartOf, prevPeriodStart } from "../domain/periods";
import { habitsFor, isChecked, isComplete, percent, progressIn } from "../domain/select";
import { MAX_GRACE_PER_MONTH } from "../domain/config";
import { dailyStreaks } from "../domain/stats";
import { daysInactive, streakAtRisk } from "../domain/insights";
import { doneToday, dueNow } from "../domain/todos";
import { affirmationFor } from "../domain/affirmations";
import { partOf } from "../domain/habits";
import { XP_PER_CHECK } from "../domain/xp";
import { heartBurst } from "../fx/confetti";
import { sfx } from "../fx/sound";
import { useHour, useSlot } from "../state/hooks";
import { AddHabit } from "./AddHabit";
import { AddTodo, TodoRows } from "./TodoList";
import { Mascot, type Mood } from "./Mascot";
import type { Undoable } from "./Undo";

interface Props {
  readonly frequency: Frequency;
  readonly state: AppState;
  readonly today: DateKey;
  readonly dispatch: Dispatch<Action>;
  readonly onUndo: Undoable;
}

type Tick = (habit: Habit, done: boolean) => (event: ChangeEvent<HTMLInputElement>) => void;
type Remove = (habit: Habit) => void;

const NOUN: Record<Frequency, string> = { daily: "day", weekly: "week", biweekly: "2 weeks", monthly: "month" };

export function PeriodTab({ frequency, state, today, dispatch, onUndo }: Props) {
  const { range } = state;
  const first = listPeriods(frequency, range)[0];
  const last = periodStartOf(frequency, range.end, range);
  const current = periodStartOf(frequency, clampDate(today, range), range);
  const [period, setPeriod] = useState<PeriodStart>(current);

  if (first === undefined) return null;
  const progress = progressIn(state, frequency, period);
  const allDone = isComplete(progress);
  const isToday = frequency === "daily" && period === today;

  const tick: Tick = (habit, done) => (event) => {
    if (!done) {
      const rect = event.currentTarget.parentElement?.getBoundingClientRect();
      if (rect) heartBurst(rect.left + 20, rect.top + 10);
      sfx.tap();
    } else sfx.untap();
    dispatch({ type: "toggle", habitId: habit.id, period, today });
  };

  const remove: Remove = (habit) => {
    dispatch({ type: "archiveHabit", habitId: habit.id, today });
    onUndo(`Removed “${habit.name}”`, () => dispatch({ type: "restoreHabit", habitId: habit.id }));
  };

  const doneAll = (
    <button
      className="bigbtn"
      onClick={() => {
        if (!allDone) sfx.fullDay();
        dispatch({ type: "setAll", frequency, period, done: !allDone, today });
      }}
    >
      {allDone ? "↩️ undo all" : "✨ done all"}
    </button>
  );

  const nav = (
    <div className="nav">
      <button className="edit round" disabled={period <= first} onClick={() => setPeriod(prevPeriodStart(frequency, period, range))} aria-label={`Previous ${NOUN[frequency]}`}>◀</button>
      <div className="title">
        <h2>{periodLabel(frequency, period)}</h2>
        {period !== current && (
          <button className="link" onClick={() => setPeriod(current)}>jump to this {NOUN[frequency]}</button>
        )}
      </div>
      <button className="edit round" disabled={period >= last} onClick={() => setPeriod(nextPeriodStart(frequency, period))} aria-label={`Next ${NOUN[frequency]}`}>▶</button>
    </div>
  );

  if (frequency === "daily") {
    return (
      <>
        <Cheer state={state} period={period} today={today} />
        {nav}
        <Notes state={state} period={period} today={today} />
        <Routines state={state} period={period} today={today} dispatch={dispatch} tick={tick} remove={remove} />
        {progress.total > 0 && doneAll}
        <GraceLine state={state} period={period} today={today} dispatch={dispatch} />
        {isToday && <TodayTodos state={state} today={today} dispatch={dispatch} onUndo={onUndo} />}
        {isToday && (
          <div className="adders">
            <AddTodo today={today} dispatch={dispatch} defaultDue={today} />
          </div>
        )}
      </>
    );
  }

  const habits = habitsFor(state, frequency, period);
  const pct = percent(progress);
  return (
    <section className="card" aria-label={`${frequency} habits`}>
      {nav}
      <div className="mini" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct ?? 0}>
        <i style={{ width: `${pct ?? 0}%` }} />
      </div>
      <p className="muted">{progress.total === 0 ? "No habits for this period." : `${progress.done} of ${progress.total} done${allDone ? " 🎉" : ""}`}</p>
      <ul className="habits">
        {habits.map((habit) => (
          <HabitRow key={habit.id} habit={habit} done={isChecked(state, habit.id, period)} tick={tick} remove={remove} />
        ))}
      </ul>
      {progress.total > 0 && doneAll}
      <div className="adders">
        <AddHabit frequency={frequency} today={today} dispatch={dispatch} />
      </div>
    </section>
  );
}

function HabitRow({ habit, done, tick, remove }: { readonly habit: Habit; readonly done: boolean; readonly tick: Tick; readonly remove: Remove }) {
  return (
    <li className={done ? "habit done" : "habit"}>
      <label>
        <input type="checkbox" checked={done} onChange={tick(habit, done)} />
        <span className="box" aria-hidden="true">{done ? "💗" : ""}</span>
        <span className="name">{habit.name}</span>
        <span className="xp">+{XP_PER_CHECK[habit.frequency]}</span>
      </label>
      <button className="x" aria-label={`Remove ${habit.name}`} onClick={() => remove(habit)}>✕</button>
    </li>
  );
}

/** The bunny's "next up" card and the streak card, like the original game. */
function Cheer({ state, period, today }: { readonly state: AppState; readonly period: PeriodStart; readonly today: DateKey }) {
  const progress = progressIn(state, "daily", period);
  const streak = dailyStreaks(state, today).current;
  const mood: Mood = isComplete(progress) ? (streak >= 7 ? "crown" : "cheer") : progress.done === 0 ? "sleep" : "happy";
  const morning = routineProgress(state, period, "morning");
  const night = routineProgress(state, period, "night");
  const next = !isComplete(morning) ? { icon: "🌸", name: "Morning Glow", left: morning.total - morning.done } : !isComplete(night) ? { icon: "🌙", name: "Night Glow", left: night.total - night.done } : null;
  return (
    <>
      <div className="nextup">
        <Mascot mood={mood} />
        <div className="nt">
          {next === null ? (
            <>all glowed up today! 💖<small>so proud of you</small></>
          ) : (
            <>next up: {next.icon} {next.name}<small>{next.left} step{next.left === 1 ? "" : "s"} left</small></>
          )}
        </div>
      </div>
      <div className="streak">
        <span className="flame">🔥</span> <b>{streak}</b> <b className="t">day streak</b>
        <small>{streak === 0 ? "finish your morning + night glow to light it up 🔥" : "keep it going, you're glowing! ✨"}</small>
      </div>
    </>
  );
}

function routineProgress(state: AppState, period: PeriodStart, part: "morning" | "night"): Progress {
  const habits = habitsFor(state, "daily", period).filter((h) => partOf(h) === part);
  return { done: habits.filter((h) => isChecked(state, h.id, period)).length, total: habits.length };
}

/** Welcome-back / streak-at-risk notes, and the one-tap start while nothing is done yet. */
function Notes({ state, period, today }: { readonly state: AppState; readonly period: PeriodStart; readonly today: DateKey }) {
  const hour = useHour();
  const isToday = period === today;
  const progress = progressIn(state, "daily", period);
  const risk = isToday ? streakAtRisk(state, today, hour) : null;
  const away = isToday && progress.done === 0 ? daysInactive(state, today) : null;
  return (
    <>
      {away !== null && away >= 3 && <p className="note welcome">💖 Welcome back! A fresh start today. Just tick one thing and we're rolling.</p>}
      {risk !== null && (
        <p className="note risk" role="status">
          🔥 Your {risk.streak}-day streak is on the line tonight: {risk.left} to go. You've got this, or use a grace day below.
        </p>
      )}
    </>
  );
}

interface RoutinesProps {
  readonly state: AppState;
  readonly period: PeriodStart;
  readonly today: DateKey;
  readonly dispatch: Dispatch<Action>;
  readonly tick: Tick;
  readonly remove: Remove;
}

/** Midday boost, Morning Glow and Night Glow, plus the chest that opens when the night routine is done. */
function Routines({ state, period, today, dispatch, tick, remove }: RoutinesProps) {
  const slot = useSlot();
  const habits = habitsFor(state, "daily", period);
  const isToday = period === today;
  const parts = [
    { part: "morning" as const, title: "🌸 Morning Glow" },
    { part: "night" as const, title: "🌙 Night Glow" },
  ];
  const night = routineProgress(state, period, "night");
  const chestOpen = isComplete(night) || (night.total === 0 && habits.length > 0);

  return (
    <>
      {isToday && slot === "midday" && (
        <section className="card">
          <div className="slotname">🌤 midday boost 🌤</div>
          <div className="affirmtxt">{affirmationFor(state, period, "midday")}</div>
        </section>
      )}
      {parts.map(({ part, title }) => {
        const mine = habits.filter((h) => partOf(h) === part);
        const progress = routineProgress(state, period, part);
        return (
          <section className="card" key={part} aria-label={title}>
            <h2>
              {title} <span>{progress.done}/{progress.total}</span>
            </h2>
            <div className="mini" role="progressbar" aria-label={`${title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent(progress) ?? 0}>
              <i style={{ width: `${percent(progress) ?? 0}%` }} />
            </div>
            <ul className="habits">
              {mine.map((habit) => (
                <HabitRow key={habit.id} habit={habit} done={isChecked(state, habit.id, period)} tick={tick} remove={remove} />
              ))}
            </ul>
            {mine.length === 0 && <p className="muted">Nothing here yet.</p>}
            {part === "morning" && (
              <>
                <div className="slotname">🌷 morning affirmation 🌷</div>
                <div className="affirmtxt">{affirmationFor(state, period, "morning")}</div>
              </>
            )}
            {part === "night" && (
              <div className={chestOpen ? "chest ready" : "chest locked"}>
                <span className="ico" aria-hidden="true">{chestOpen ? "🎁" : "🔒"}</span>
                {chestOpen ? (
                  <div className="affirmtxt">{affirmationFor(state, period, "night")}</div>
                ) : (
                  <p>Finish your Night Glow first 🌙</p>
                )}
              </div>
            )}
            <div className="adders">
              <AddHabit frequency="daily" part={part} today={today} dispatch={dispatch} />
            </div>
          </section>
        );
      })}
    </>
  );
}

function GraceLine({ state, period, today, dispatch }: { readonly state: AppState; readonly period: PeriodStart; readonly today: DateKey; readonly dispatch: Dispatch<Action> }) {
  const progress = progressIn(state, "daily", period);
  const used = state.grace.filter((g) => g.slice(0, 7) === period.slice(0, 7)).length;
  const left = MAX_GRACE_PER_MONTH - used;
  if (state.grace.includes(period)) {
    return (
      <p className="grace on">
        🛡️ Grace day: your streak is protected.{" "}
        <button className="link" onClick={() => dispatch({ type: "removeGrace", date: period })}>take it back</button>
      </p>
    );
  }
  if (period > today || isComplete(progress) || left <= 0) return null;
  return (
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
  );
}

function TodayTodos({ state, today, dispatch, onUndo }: Pick<Props, "state" | "today" | "dispatch" | "onUndo">) {
  const todos = [...dueNow(state.todos, today), ...doneToday(state.todos, today)];
  if (todos.length === 0) return null;
  return (
    <section className="card todos-today">
      <h2>✅ To-do today</h2>
      <TodoRows todos={todos} today={today} dispatch={dispatch} onUndo={onUndo} />
    </section>
  );
}

