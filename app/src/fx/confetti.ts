const COLORS = ["#D4AF37", "#F5F0E8", "#C4A0A0", "#ff5fa8", "#ff9ccc"];
const LIFETIME = 4800;

interface Piece { x: number; y: number; vx: number; vy: number; size: number; rot: number; vr: number; color: string; shape: number }

const reducedMotion = (): boolean => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** A short burst of falling confetti over the whole screen. */
export function confetti(): void {
  if (reducedMotion()) return;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:50";
  const dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  document.body.appendChild(canvas);
  const g = canvas.getContext("2d");
  if (!g) {
    canvas.remove();
    return;
  }
  const born = performance.now();
  const pieces: Piece[] = Array.from({ length: 110 }, (_, i) => ({
    x: Math.random() * canvas.width,
    y: -Math.random() * canvas.height * 0.5,
    vx: (Math.random() - 0.5) * 0.8 * dpr,
    vy: (1.2 + Math.random() * 1.6) * dpr,
    size: (5 + Math.random() * 7) * dpr,
    rot: Math.random() * 6,
    vr: (Math.random() - 0.5) * 0.1,
    color: COLORS[i % COLORS.length]!,
    shape: i % 3,
  }));

  const frame = (now: number): void => {
    const age = now - born;
    if (age > LIFETIME) {
      canvas.remove();
      return;
    }
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.globalAlpha = Math.min(1, (LIFETIME - age) / 800);
    for (const p of pieces) {
      p.y += p.vy;
      p.x += p.vx + Math.sin((now + p.y) / 400) * 0.4;
      p.rot += p.vr;
      g.fillStyle = p.color;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      if (p.shape === 0) g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      else if (p.shape === 1) g.fillText("★", -p.size / 2, p.size / 2);
      else {
        g.beginPath();
        g.arc(0, 0, p.size / 2, 0, 7);
        g.fill();
      }
      g.restore();
    }
    requestAnimationFrame(frame);
  };
  g.font = `${12 * dpr}px sans-serif`;
  requestAnimationFrame(frame);
}

/** A few hearts float up from a point (the checkbox you just tapped). */
export function heartBurst(x: number, y: number): void {
  if (reducedMotion()) return;
  for (let i = 0; i < 5; i++) {
    const heart = document.createElement("span");
    heart.textContent = ["💖", "💗", "✨", "💕", "🌸"][i % 5] ?? "💖";
    heart.setAttribute("aria-hidden", "true");
    const dx = (Math.random() - 0.5) * 90;
    heart.style.cssText = `position:fixed;left:${x}px;top:${y}px;font-size:${14 + Math.random() * 10}px;pointer-events:none;z-index:60;transition:transform .9s ease-out,opacity .9s ease-out;opacity:1`;
    document.body.appendChild(heart);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        heart.style.transform = `translate(${dx}px,${-50 - Math.random() * 50}px) scale(1.2)`;
        heart.style.opacity = "0";
      }),
    );
    window.setTimeout(() => heart.remove(), 1000);
  }
}
