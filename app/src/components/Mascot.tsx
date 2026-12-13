export type Mood = "sleep" | "happy" | "cheer" | "crown";

/** The bunny. Its face follows how the day is going. */
export function Mascot({ mood }: { readonly mood: Mood }) {
  return (
    <div className={`mascot ${mood}`} role="img" aria-label={`Bunny is ${mood === "sleep" ? "sleepy" : mood === "happy" ? "happy" : "celebrating"}`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <ellipse cx="38" cy="28" rx="13" ry="28" transform="rotate(-12 38 28)" fill="#fff" stroke="#e0559a" strokeWidth="3" />
        <ellipse cx="38" cy="31" rx="6" ry="17" transform="rotate(-12 38 31)" fill="#ffb3d9" />
        <ellipse cx="82" cy="28" rx="13" ry="28" transform="rotate(12 82 28)" fill="#fff" stroke="#e0559a" strokeWidth="3" />
        <ellipse cx="82" cy="31" rx="6" ry="17" transform="rotate(12 82 31)" fill="#ffb3d9" />
        <ellipse cx="60" cy="76" rx="42" ry="34" fill="#fff" stroke="#e0559a" strokeWidth="3" />
        <g transform="translate(88 46) rotate(15)">
          <path d="M0 0 L-15 -10 L-15 10 Z" fill="#ff4fa3" stroke="#b0206b" strokeWidth="2" strokeLinejoin="round" />
          <path d="M0 0 L15 -10 L15 10 Z" fill="#ff4fa3" stroke="#b0206b" strokeWidth="2" strokeLinejoin="round" />
          <circle r="5" fill="#ff8cc6" stroke="#b0206b" strokeWidth="2" />
        </g>
        <ellipse cx="34" cy="86" rx="8" ry="5" fill="#ff8cc6" opacity=".55" />
        <ellipse cx="86" cy="86" rx="8" ry="5" fill="#ff8cc6" opacity=".55" />
        <g className="eo">
          <ellipse cx="45" cy="76" rx="5" ry="6.5" fill="#7a1d52" />
          <circle cx="47" cy="73.5" r="2" fill="#fff" />
          <ellipse cx="75" cy="76" rx="5" ry="6.5" fill="#7a1d52" />
          <circle cx="77" cy="73.5" r="2" fill="#fff" />
        </g>
        <g className="eh" fill="none" stroke="#7a1d52" strokeWidth="3.5" strokeLinecap="round">
          <path d="M39 78 Q45 69 51 78" />
          <path d="M69 78 Q75 69 81 78" />
        </g>
        <g className="es" fill="none" stroke="#7a1d52" strokeWidth="3.5" strokeLinecap="round">
          <path d="M39 74 Q45 81 51 74" />
          <path d="M69 74 Q75 81 81 74" />
        </g>
        <path d="M54 87 Q60 94 66 87" fill="none" stroke="#7a1d52" strokeWidth="3" strokeLinecap="round" />
        <g className="cr">
          <path d="M45 20 L50 6 L60 16 L70 6 L75 20 Z" fill="#ffd23f" stroke="#b8860b" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="60" cy="12" r="2.5" fill="#ff4fa3" />
        </g>
      </svg>
    </div>
  );
}
