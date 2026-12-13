import { useEffect } from "react";

export interface PendingUndo {
  readonly id: number;
  readonly label: string;
  readonly run: () => void;
}

const SHOW_MS = 7000;

export function UndoToast({ pending, onDone }: { readonly pending: PendingUndo | null; readonly onDone: () => void }) {
  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(onDone, SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [pending, onDone]);

  if (!pending) return null;
  return (
    <div className="undo" role="status">
      <span>{pending.label}</span>
      <button
        onClick={() => {
          pending.run();
          onDone();
        }}
      >
        Undo
      </button>
      <button className="close" aria-label="Dismiss" onClick={onDone}>✕</button>
    </div>
  );
}
