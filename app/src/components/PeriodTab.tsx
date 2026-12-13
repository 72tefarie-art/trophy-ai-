import { useState, type Dispatch, type FormEvent } from "react";
import type { Action, AppState, DateKey, Frequency, PeriodStart } from "../domain/types";
import { clampDate, listPeriods, nextPeriodStart, periodLabel, periodStartOf, prevPeriodStart } from "../domain/periods";
import { habitsFor, isChecked, percent, progressIn } from "../domain/select";
import { newHabitId } from "../domain/habits";
import { MAX_HABIT_NAME_LENGTH } from "../domain/config";
import { doneToday, dueNow } from "../domain/todos";
import { AffirmationCard } from "./AffirmationCard";
import { AddTodo, TodoRows } from "./TodoList";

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

      {frequency === "daily" && <AffirmationCard state={state} date={period} today={today} dispatch={dispatch} />}

      <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct ?? 0}>
        <span style={{ width: `${pct ?? 0}%` }} />
      </div>
      <p className="muted">{progress.total === 0 ? "No habits for this period." : `${progress.done} of ${progress.total} done${pct === 100 ? " 🎉" : ""}`}</p>

      <ul className="habits">
        {habits.map((habit) => {
          const done = isChecked(state, habit.id, period);
          return (
            <li key={habit.id} className={done ? "habit done" : "habit"}>
              <label>
                <input type="checkbox" checked={done} disabled={isFuture} onChange={() => dispatch({ type: "toggle", habitId: habit.id, period, today })} />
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
