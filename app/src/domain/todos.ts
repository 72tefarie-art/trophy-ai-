import type { DateKey, Todo } from "./types";

/** Open and due today or earlier (or with no date): what "today" should show. Overdue ones come first. */
export const dueNow = (todos: readonly Todo[], today: DateKey): Todo[] =>
  todos.filter((t) => t.doneAt === null && (t.due === null || t.due <= today)).sort(byDue);

/** Finished today, so ticking one doesn't make it vanish. */
export const doneToday = (todos: readonly Todo[], today: DateKey): Todo[] => todos.filter((t) => t.doneAt === today);

export const upcoming = (todos: readonly Todo[], today: DateKey): Todo[] =>
  todos.filter((t) => t.doneAt === null && t.due !== null && t.due > today).sort(byDue);

export const completed = (todos: readonly Todo[]): Todo[] =>
  todos.filter((t) => t.doneAt !== null).sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? ""));

export const isOverdue = (todo: Todo, today: DateKey): boolean => todo.doneAt === null && todo.due !== null && todo.due < today;

function byDue(a: Todo, b: Todo): number {
  if (a.due === b.due) return a.createdAt.localeCompare(b.createdAt);
  if (a.due === null) return 1;
  if (b.due === null) return -1;
  return a.due.localeCompare(b.due);
}
