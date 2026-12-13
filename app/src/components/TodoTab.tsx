import type { Dispatch } from "react";
import type { Action, AppState, DateKey } from "../domain/types";
import { completed, doneToday, dueNow, upcoming } from "../domain/todos";
import { AddTodo, TodoRows } from "./TodoList";
import type { Undoable } from "./Undo";

interface Props {
  readonly state: AppState;
  readonly today: DateKey;
  readonly dispatch: Dispatch<Action>;
  readonly onUndo: Undoable;
}

export function TodoTab({ state, today, dispatch, onUndo }: Props) {
  const now = [...dueNow(state.todos, today), ...doneToday(state.todos, today)];
  const later = upcoming(state.todos, today);
  const doneEarlier = completed(state.todos).filter((t) => t.doneAt !== today);

  return (
    <section className="card" aria-label="To-do list">
      <p className="muted">One-off tasks. They show up on the Daily tab on the day they're due and never affect your streak.</p>
      <AddTodo today={today} dispatch={dispatch} alwaysOpen />

      <h3>Today and overdue</h3>
      {now.length === 0 ? <p className="muted">Nothing due. 🎀</p> : <TodoRows todos={now} today={today} dispatch={dispatch} onUndo={onUndo} />}

      {later.length > 0 && (
        <>
          <h3>Coming up</h3>
          <TodoRows todos={later} today={today} dispatch={dispatch} onUndo={onUndo} />
        </>
      )}

      {doneEarlier.length > 0 && (
        <details>
          <summary>✅ Finished ({doneEarlier.length})</summary>
          <TodoRows todos={doneEarlier} today={today} dispatch={dispatch} onUndo={onUndo} />
        </details>
      )}
    </section>
  );
}
