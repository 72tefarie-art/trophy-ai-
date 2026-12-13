import { useState, type Dispatch, type FormEvent } from "react";
import type { Action, DateKey, Todo } from "../domain/types";
import { isDateKey, asDateKey, shortDate } from "../domain/periods";
import { newTodoId } from "../domain/habits";
import { MAX_TODO_LENGTH } from "../domain/config";
import { isOverdue } from "../domain/todos";

interface RowsProps {
  readonly todos: readonly Todo[];
  readonly today: DateKey;
  readonly dispatch: Dispatch<Action>;
}

export function TodoRows({ todos, today, dispatch }: RowsProps) {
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
            <button className="x" aria-label={`Delete ${todo.text}`} onClick={() => dispatch({ type: "deleteTodo", todoId: todo.id })}>✕</button>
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
}

export function AddTodo({ today, dispatch, defaultDue = null }: AddProps) {
  const [text, setText] = useState("");
  const [due, setDue] = useState<string>(defaultDue ?? "");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    dispatch({ type: "addTodo", id: newTodoId(), text, due: isDateKey(due) ? asDateKey(due) : null, today });
    setText("");
  };

  return (
    <form className="add todo-add" onSubmit={submit}>
      <input value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_TODO_LENGTH} placeholder="New to-do…" aria-label="New to-do" />
      <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date (optional)" />
      <button type="submit" disabled={text.trim() === ""}>Add</button>
    </form>
  );
}
