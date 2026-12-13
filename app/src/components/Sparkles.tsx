const BITS = ["✨", "💗", "🎀", "✨", "💖", "🌸", "✨", "💗"];

/** Slow floating sparkles behind the page, like the original game. Hidden for reduced motion. */
export function Sparkles() {
  return (
    <div className="sparkles" aria-hidden="true">
      {BITS.map((bit, i) => (
        <span key={i} style={{ left: `${6 + i * 12}%`, animationDuration: `${14 + (i % 4) * 4}s`, animationDelay: `${-i * 3}s`, fontSize: `${16 + (i % 3) * 5}px` }}>
          {bit}
        </span>
      ))}
    </div>
  );
}
