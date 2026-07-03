// Small Web Audio sting generator so flips/matches/wins get an audible cue
// without shipping any audio asset files. Every entry point is defensive —
// browsers without Web Audio (or with autoplay locked) just get silence.
let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, start: number, duration: number, type: OscillatorType = "sine", peak = 0.12) {
  const c = getCtx();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t0 = c.currentTime + start;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  } catch {
    // audio is a nice-to-have; never let it break gameplay
  }
}

export const sound = {
  flip: () => tone(440, 0, 0.08, "triangle", 0.07),
  match: () => {
    tone(523.25, 0, 0.14, "sine", 0.1);
    tone(659.25, 0.08, 0.16, "sine", 0.1);
    tone(783.99, 0.16, 0.22, "sine", 0.1);
  },
  mismatch: () => tone(180, 0, 0.22, "sawtooth", 0.06),
  win: () => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.12, 0.28, "triangle", 0.09));
  },
};
