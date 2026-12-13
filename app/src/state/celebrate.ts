import { useEffect, useRef, useState, type MutableRefObject } from "react";
import type { Action, AppState, DateKey } from "../domain/types";
import { periodStartOf } from "../domain/periods";
import { isComplete, progressIn } from "../domain/select";
import { computeStats } from "../domain/stats";
import { milestoneFor } from "../domain/insights";
import { computeXp, levelFor, rankFor } from "../domain/xp";
import { confetti } from "../fx/confetti";
import { sfx } from "../fx/sound";

const CELEBRATING: ReadonlySet<Action["type"]> = new Set(["toggle", "setAll", "toggleTodo"]);

interface Snapshot { readonly level: number; readonly dayComplete: boolean; readonly milestone: number }

function snapshot(state: AppState, today: DateKey): Snapshot {
  const day = periodStartOf("daily", today, state.range);
  return {
    level: levelFor(computeXp(state, today)).level,
    dayComplete: isComplete(progressIn(state, "daily", day)),
    milestone: milestoneFor(computeStats(state, today).streaks.current),
  };
}

/** Plays the big moments: level up, a fully done day, a new streak milestone (3, 7, 14, 30 days and on). Returns a message to show. */
export function useCelebrations(state: AppState, today: DateKey, lastAction: MutableRefObject<Action["type"] | null>): string {
  const previous = useRef<Snapshot>(snapshot(state, today));
  const [message, setMessage] = useState("");

  useEffect(() => {
    const now = snapshot(state, today);
    const before = previous.current;
    previous.current = now;
    const action = lastAction.current;
    lastAction.current = null;
    if (action === null || !CELEBRATING.has(action)) return;

    const leveled = now.level > before.level;
    const milestone = now.milestone > before.milestone;
    if (leveled || milestone) {
      const parts = [leveled ? `⬆️ Level ${now.level}: ${rankFor(now.level).name}!` : "", milestone ? `🔥 ${now.milestone}-day streak!` : ""];
      setMessage(parts.filter(Boolean).join(" "));
      confetti();
      if (leveled) sfx.level();
      else sfx.streak();
    } else if (now.dayComplete && !before.dayComplete) {
      setMessage("🎉 Everything done today!");
      confetti();
      sfx.fullDay();
    }
  }, [state, today, lastAction]);

  useEffect(() => {
    if (message === "") return;
    const timer = window.setTimeout(() => setMessage(""), 3200);
    return () => window.clearTimeout(timer);
  }, [message]);

  return message;
}
