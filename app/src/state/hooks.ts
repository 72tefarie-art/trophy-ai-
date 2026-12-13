import { useEffect, useReducer, useState } from "react";
import type { AffirmationSlot, AppState, DateKey } from "../domain/types";
import { slotForHour } from "../domain/affirmations";
import { reducer } from "../domain/reducer";
import { dateKeyFromLocal } from "../domain/periods";
import { loadState, saveState } from "./storage";

const browserStore = (): Storage | null => {
  try {
    return window.localStorage;
  } catch {
    return null; // storage blocked
  }
};

/** App state with automatic load on start and save on every change. */
export function useAppState() {
  const [state, dispatch] = useReducer(reducer, null, (): AppState => loadState(browserStore()));
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    setSaved(saveState(browserStore(), state));
  }, [state]);
  return { state, dispatch, saved } as const;
}

/** Today's local date, refreshed when the tab regains focus or midnight passes. */
export function useToday(): DateKey {
  const [today, setToday] = useState<DateKey>(() => dateKeyFromLocal(new Date()));
  useEffect(() => {
    const refresh = () => setToday(dateKeyFromLocal(new Date()));
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return today;
}

/** Morning, midday or night by the clock, rechecked every minute. */
export function useSlot(): AffirmationSlot {
  const [slot, setSlot] = useState<AffirmationSlot>(() => slotForHour(new Date().getHours()));
  useEffect(() => {
    const timer = window.setInterval(() => setSlot(slotForHour(new Date().getHours())), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return slot;
}
