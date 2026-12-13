/* Synthesized sounds (no audio files). Muted state is remembered. */
const MUTE_KEY = "trophy-sound-off";

let muted = false;
try {
  muted = localStorage.getItem(MUTE_KEY) === "1";
} catch {
  /* storage blocked: sound stays on for this visit */
}

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (!ctx) {
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) ctx = new Ctor();
    } catch {
      ctx = null;
    }
  }
  if (ctx?.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, length: number, type: OscillatorType, volume: number, slideTo?: number): void {
  const a = audio();
  if (!a || muted) return;
  const t = a.currentTime + start;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain);
  gain.connect(a.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

export const sfx = {
  tap: () => tone(880, 0, 0.09, "triangle", 0.12, 1320),
  untap: () => tone(440, 0, 0.07, "triangle", 0.08),
  fullDay: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.09, 0.4, "triangle", 0.1)),
  level: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.25, "square", 0.05));
    tone(1047, 0.5, 0.6, "square", 0.05);
  },
  streak: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.3, "triangle", 0.1)),
  grace: () => tone(330, 0, 0.25, "sine", 0.1, 440),
} as const;

export const isMuted = (): boolean => muted;
export function setMuted(value: boolean): void {
  muted = value;
  try {
    localStorage.setItem(MUTE_KEY, value ? "1" : "0");
  } catch {
    /* ignore */
  }
}
