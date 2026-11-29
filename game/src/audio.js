// Tiny sounds, made with the Web Audio API and nothing else: a click, a snap when a beam
// breaks, and a little fanfare when cargo reaches the flag. Silent until the first gesture.
let context = null;

function audio() {
  try {
    if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
    if (context.state === 'suspended') void context.resume();
    return context;
  } catch {
    return null;
  }
}

function blip(freq, seconds, type = 'sine', gain = 0.08) {
  const ctx = audio();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  } catch {
    // Sound is garnish: a failure here never stops the game.
  }
}

export function playClick() {
  blip(660, 0.06, 'triangle', 0.05);
}

export function playSnap() {
  blip(140, 0.12, 'sawtooth', 0.07);
  blip(90, 0.16, 'square', 0.05);
}

export function playBoom() {
  blip(70, 0.35, 'sawtooth', 0.12);
}

export function playFanfare() {
  blip(523, 0.12, 'sine', 0.08);
  setTimeout(() => blip(659, 0.12, 'sine', 0.08), 110);
  setTimeout(() => blip(784, 0.22, 'sine', 0.09), 220);
}
