import type { AppState, DateKey } from "../domain/types";
import { computeXp, levelFor, rankFor } from "../domain/xp";
import { computeStats } from "../domain/stats";

/** Rank badge, level and XP bar. Everything here is derived from the state, nothing extra is saved. */
export function Hud({ state, today }: { readonly state: AppState; readonly today: DateKey }) {
  const xp = computeXp(state, today);
  const level = levelFor(xp);
  const rank = rankFor(level.level);
  const { streaks } = computeStats(state, today);
  return (
    <div className="hud" aria-label="Level and streak">
      <div className="badge" aria-hidden="true">
        <b>{level.level}</b>
        <span>{rank.icon}</span>
      </div>
      <div className="hud-main">
        <div className="hud-top">
          <strong>{rank.name}</strong>
          <span>🔥 {streaks.current}</span>
        </div>
        <div className="bar" role="progressbar" aria-label="XP to next level" aria-valuemin={0} aria-valuemax={level.need} aria-valuenow={level.into}>
          <span style={{ width: `${Math.round((level.into / level.need) * 100)}%` }} />
        </div>
        <small>{level.into} / {level.need} XP · {xp} total</small>
      </div>
    </div>
  );
}
