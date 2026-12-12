// Tiny WebAudio synth: footsteps, pickups, stings and a soft pad loop.
// No audio files, nothing loaded over the network.
let ctx = null;
let muted = false;
let padTimer = null;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  amp.gain.setValueAtTime(gain, ac.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

export const sfx = {
  step() { tone(180 + Math.random() * 40, 0.06, "triangle", 0.03); },
  bump() { tone(90, 0.09, "square", 0.04, 60); },
  gem() { tone(880, 0.14, "sine", 0.09); setTimeout(() => tone(1318, 0.18, "sine", 0.08), 60); },
  key() { [659, 880, 1174].forEach((f, i) => setTimeout(() => tone(f, 0.22, "triangle", 0.1), i * 90)); },
  hurt() { tone(320, 0.3, "sawtooth", 0.1, 110); },
  trap() { tone(1400, 0.12, "square", 0.05, 300); },
  hint() { tone(523, 0.2, "sine", 0.07, 784); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.35, "triangle", 0.11), i * 120)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, "triangle", 0.1), i * 160)); },
  click() { tone(700, 0.06, "sine", 0.05); },
};

export function startPad() {
  if (padTimer) return;
  const chords = [[220, 277, 330], [196, 247, 294], [175, 220, 262], [165, 208, 247]];
  let i = 0;
  const play = () => {
    if (!muted) chords[i % chords.length].forEach((f) => tone(f, 3.6, "sine", 0.018));
    i++;
  };
  play();
  padTimer = setInterval(play, 3600);
}
