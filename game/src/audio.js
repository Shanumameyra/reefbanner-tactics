// Synthesized WebAudio: sea-shanty arpeggio + hit/miss/heal/boom blips.
// No audio files, nothing loaded. Starts only after a user gesture.
let ctx = null, muted = false, musicTimer = null, step = 0;
const NOTES = [262, 330, 392, 523, 392, 330, 294, 392, 262, 330, 392, 587, 523, 392, 330, 294];
export function initAudio() {
  if (ctx) { ctx.resume?.(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  if (!ctx) return;
  musicTimer = setInterval(() => { if (!muted) tone(NOTES[step++ % NOTES.length], 0.22, 'triangle', 0.035); }, 340);
}
function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ctx.currentTime + dur);
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
}
export const sfx = {
  select: () => tone(660, 0.07, 'sine', 0.05),
  move: () => tone(330, 0.1, 'triangle', 0.05, 120),
  hit: () => tone(180, 0.16, 'square', 0.07, -90),
  crit: () => { tone(880, 0.2, 'square', 0.08, -400); tone(1320, 0.25, 'sine', 0.06); },
  miss: () => tone(520, 0.18, 'sine', 0.05, -260),
  heal: () => { tone(523, 0.18, 'sine', 0.06); setTimeout(() => tone(784, 0.22, 'sine', 0.06), 90); },
  boom: () => tone(90, 0.5, 'sawtooth', 0.14, -50),
  win: () => [523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,0.3,'triangle',0.08), i*130)),
  lose: () => [392,330,262,196].forEach((f,i)=>setTimeout(()=>tone(f,0.32,'triangle',0.08), i*150)),
};
export function toggleMute() { muted = !muted; return muted; }
export const isMuted = () => muted;
