import { useState, type Dispatch, type FormEvent } from "react";
import type { Action, DateKey, Todo } from "../domain/types";
import { isDateKey, asDateKey, shortDate } from "../domain/periods";
import { newTodoId } from "../domain/habits";
import { MAX_TODO_LENGTH } from "../domain/config";
import { isOverdue } from "../domain/todos";
import type { Undoable } from "./Undo";

interface RowsProps {
  readonly todos: readonly Todo[];
  readonly today: DateKey;
  readonly dispatch: Dispatch<Action>;
  readonly onUndo: Undoable;
}

export function TodoRows({ todos, today, dispatch, onUndo }: RowsProps) {
  if (todos.length === 0) return null;
  return (
    <ul className="habits">
      {todos.map((todo) => {
        const done = todo.doneAt !== null;
        return (
          <li key={todo.id} className={done ? "habit done" : "habit"}>
            <label>
              <input type="checkbox" checked={done} onChange={() => dispatch({ type: "toggleTodo", todoId: todo.id, today })} />
              <span className="box" aria-hidden="true">{done ? "💗" : ""}</span>
              <span className="name">
                {todo.text}
                {todo.due !== null && (
                  <small className={isOverdue(todo, today) ? "due late" : "due"}>
                    {isOverdue(todo, today) ? "overdue · " : "due "}{shortDate(todo.due)}
                  </small>
                )}
              </span>
            </label>
            <button
              className="x"
              aria-label={`Delete ${todo.text}`}
              onClick={() => {
                dispatch({ type: "deleteTodo", todoId: todo.id });
                onUndo(`Deleted “${todo.text}”`, () => dispatch({ type: "restoreTodo", todo }));
              }}
            >
              ✕
            </button>
          </li>
        );
      })}
    </ul>
  );
}

interface AddProps {
  readonly today: DateKey;
  readonly dispatch: Dispatch<Action>;
  /** Pre-filled due date, e.g. the day being viewed. */
  readonly defaultDue?: DateKey | null;
  /** Show the form straight away instead of behind a button. */
  readonly alwaysOpen?: boolean;
}

/** A labeled "New to-do" button that opens its own form. */
export function AddTodo({ today, dispatch, defaultDue = null, alwaysOpen = false }: AddProps) {
  const [open, setOpen] = useState(alwaysOpen);
  const [text, setText] = useState("");
  const [due, setDue] = useState<string>(defaultDue ?? "");

  if (!open) return <button className="adder" onClick={() => setOpen(true)}>＋ New to-do</button>;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    dispatch({ type: "addTodo", id: newTodoId(), text, due: isDateKey(due) ? asDateKey(due) : null, today });
    setText("");
    if (!alwaysOpen) setOpen(false);
  };

  return (
    <form className="formbox" onSubmit={submit} aria-label="New to-do">
      <h4>New to-do</h4>
      <div className="add todo-add">
        <input autoFocus={!alwaysOpen} value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_TODO_LENGTH} placeholder="e.g. Book the dentist" aria-label="New to-do" />
        <label className="duelabel">Due <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date (optional)" /></label>
        <button type="submit" disabled={text.trim() === ""}>Add</button>
      </div>
      {!alwaysOpen && <button type="button" className="link" onClick={() => { setOpen(false); setText(""); }}>Cancel</button>}
    </form>
  );
}
