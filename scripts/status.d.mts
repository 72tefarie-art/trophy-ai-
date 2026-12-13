export interface Status {
  total: number; done: number; left: number; complete: boolean;
  streak: number; graceToday: boolean; inactiveDays: number | null;
}
export const PAUSE_AFTER_DAYS: number;
export function analyze(state: unknown, today: string): Status;
export function decide(slot: string, status: Status): { send: false; reason: string } | { send: true; title?: string; body?: string };
