// sound.js — SYLLINK's sounds (pure WebAudio, no files, no network).
// Tiny synthesized blips: a soft tick for picking a tile, a rising
// chime for a word, a brighter arpeggio for a chained word. Muted
// until the player interacts, and always toggleable.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function audio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function blip(freq, at, dur, type = "sine", gain = 0.08) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(0.0001, ac.currentTime + at);
  amp.gain.exponentialRampToValueAtTime(gain, ac.currentTime + at + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + at + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(ac.currentTime + at);
  osc.stop(ac.currentTime + at + dur + 0.02);
}

export function playTick() {
  blip(660, 0, 0.06, "triangle", 0.05);
}

export function playWord() {
  blip(523, 0, 0.1);
  blip(659, 0.07, 0.12);
}

export function playChain(mult) {
  const base = [523, 659, 784, 1047];
  base.slice(0, Math.min(4, mult + 1)).forEach((f, i) => blip(f, i * 0.07, 0.14));
}

export function playError() {
  blip(196, 0, 0.12, "square", 0.04);
}

export function playWin() {
  [523, 659, 784, 1047, 1319].forEach((f, i) => blip(f, i * 0.09, 0.18));
}
