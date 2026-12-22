// Tiny synthesized sound: engine hum that follows speed, countdown beeps,
// pickup chimes and a finish fanfare. No audio files, starts on first input.

let ctx = null;
let engineOsc = null;
let engineGain = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch {
    ctx = null; // Sound is a garnish; the race goes on without it.
  }
}

export function setEngine(speedFrac, boosting) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(58 + speedFrac * 165 + (boosting ? 42 : 0), t, 0.06);
  engineGain.gain.setTargetAtTime(0.016 + speedFrac * 0.03, t, 0.09);
}

function tone(freq, at, dur, type = 'sine', gain = 0.12) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

export function beep(final) {
  if (!ctx) return;
  tone(final ? 880 : 440, ctx.currentTime, final ? 0.5 : 0.18, 'square', 0.07);
}

export function pickupChime() {
  if (!ctx) return;
  const t = ctx.currentTime;
  tone(784, t, 0.12, 'triangle', 0.14);
  tone(1175, t + 0.09, 0.2, 'triangle', 0.14);
}

export function boostWhoosh() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(220, t);
  osc.frequency.exponentialRampToValueAtTime(980, t + 0.35);
  g.gain.setValueAtTime(0.001, t);
  g.gain.exponentialRampToValueAtTime(0.09, t + 0.08);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.5);
}

export function spinWobble() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, t);
  osc.frequency.exponentialRampToValueAtTime(130, t + 0.5);
  g.gain.setValueAtTime(0.11, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.6);
}

export function fanfare() {
  if (!ctx) return;
  const t = ctx.currentTime;
  [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.16, 0.42, 'triangle', 0.15));
}
