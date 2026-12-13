/** Shows an "Undo" toast. `undo` runs if the person taps it. */
export type Undoable = (label: string, undo: () => void) => void;
