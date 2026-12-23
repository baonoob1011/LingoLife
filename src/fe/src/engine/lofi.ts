type LofiState = {
  ctx: AudioContext;
  master: GainNode;
  filter: BiquadFilterNode;
  noise: AudioBufferSourceNode;
  noiseGain: GainNode;
  timer: number;
  step: number;
};

// Warm Dm9 -> G13 -> Cmaj9 -> A7b9 jazz-cafe progression (Hz)
const CHORDS = [
  [146.83, 220.0, 261.63, 329.63, 349.23], // Dm9
  [196.0, 246.94, 329.63, 349.23, 440.0], // G13
  [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
  [110.0, 196.0, 233.08, 277.18, 329.63], // A7b9
];

const MELODY = [
  523.25, 0, 587.33, 659.25, 0, 587.33, 523.25, 440.0, 493.88, 0, 523.25,
  587.33, 0, 440.0, 392.0, 0,
];

const NORMAL_VOL = 0.22;
const DUCKED_VOL = 0.055;

let active: LofiState | null = null;
let enabled = true;
let ducked = false;
let shouldPlay = false;

function targetVolume() {
  if (!enabled || !shouldPlay) return 0;
  return ducked ? DUCKED_VOL : NORMAL_VOL;
}

function updateGain() {
  if (!active) return;
  const now = active.ctx.currentTime;
  active.master.gain.cancelScheduledValues(now);
  active.master.gain.setTargetAtTime(targetVolume(), now, 0.25);
}

function playRhodesChord(state: LofiState, notes: number[], when: number) {
  notes.forEach((hz, idx) => {
    const osc = state.ctx.createOscillator();
    const tone = state.ctx.createGain();
    osc.type = idx === 0 ? "sine" : "triangle";
    osc.frequency.setValueAtTime(hz, when);
    osc.detune.setValueAtTime((idx - 2) * 3.5, when);

    const peak = idx === 0 ? 0.11 : 0.055;
    tone.gain.setValueAtTime(0.0001, when);
    tone.gain.exponentialRampToValueAtTime(peak, when + 0.045);
    tone.gain.exponentialRampToValueAtTime(peak * 0.45, when + 0.7);
    tone.gain.exponentialRampToValueAtTime(0.0001, when + 2.9);

    osc.connect(tone).connect(state.filter);
    osc.start(when);
    osc.stop(when + 3.0);
  });
}

function playPluck(state: LofiState, hz: number, when: number) {
  const osc = state.ctx.createOscillator();
  const tone = state.ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(hz, when);
  tone.gain.setValueAtTime(0.0001, when);
  tone.gain.exponentialRampToValueAtTime(0.045, when + 0.02);
  tone.gain.exponentialRampToValueAtTime(0.0001, when + 0.65);
  osc.connect(tone).connect(state.filter);
  osc.start(when);
  osc.stop(when + 0.7);
}

function playSoftKick(state: LofiState, when: number) {
  const osc = state.ctx.createOscillator();
  const g = state.ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(105, when);
  osc.frequency.exponentialRampToValueAtTime(42, when + 0.14);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(0.16, when + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.22);
  osc.connect(g).connect(state.master);
  osc.start(when);
  osc.stop(when + 0.24);
}

function playSoftRim(state: LofiState, when: number) {
  const osc = state.ctx.createOscillator();
  const g = state.ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(520, when);
  osc.frequency.exponentialRampToValueAtTime(190, when + 0.04);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(0.04, when + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.06);
  osc.connect(g).connect(state.filter);
  osc.start(when);
  osc.stop(when + 0.07);
}

function createVinylNoise(ctx: AudioContext) {
  const length = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.03 * white) / 1.03;
    const pop = Math.random() < 0.00035 ? (Math.random() - 0.5) * 0.45 : 0;
    data[i] = last * 0.25 + pop;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  return source;
}

function tick(state: LofiState) {
  if (state.ctx.state !== "running") return;
  const now = state.ctx.currentTime + 0.04;
  const beat = state.step % 16;

  if (beat % 4 === 0) {
    const chord = CHORDS[Math.floor(beat / 4) % CHORDS.length];
    playRhodesChord(state, chord, now);
  }
  if (beat % 4 === 0 || beat % 4 === 2) {
    playSoftKick(state, now);
  }
  if (beat % 4 === 1 || beat % 4 === 3) {
    playSoftRim(state, now);
  }
  const note = MELODY[beat];
  if (note > 0 && state.step >= 4) {
    playPluck(state, note, now + 0.06);
  }
  state.step += 1;
}

export function startCafeLofi() {
  shouldPlay = true;
  if (!window.AudioContext) return;
  if (!active) {
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = 0.0001;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1180;
    filter.Q.value = 0.9;

    const noise = createVinylNoise(ctx);
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.055;
    noise.connect(noiseGain).connect(filter);
    filter.connect(master).connect(ctx.destination);
    noise.start();

    const state: LofiState = {
      ctx,
      master,
      filter,
      noise,
      noiseGain,
      timer: 0,
      step: 0,
    };
    tick(state);
    // ~72 BPM half-beat pulse (~416ms per step, 1.66s per bar chord)
    state.timer = window.setInterval(() => tick(state), 780);
    active = state;
  }
  void active.ctx.resume();
  updateGain();
}

export function stopCafeLofi() {
  shouldPlay = false;
  if (!active) return;
  const state = active;
  active = null;
  window.clearInterval(state.timer);
  const now = state.ctx.currentTime;
  state.master.gain.cancelScheduledValues(now);
  state.master.gain.setTargetAtTime(0.0001, now, 0.14);
  window.setTimeout(() => {
    try {
      state.noise.stop();
    } catch {
      // ignore if already stopped
    }
    void state.ctx.close();
  }, 450);
}

export function setCafeLofiEnabled(next: boolean) {
  enabled = next;
  if (enabled && shouldPlay && !active) {
    startCafeLofi();
    return;
  }
  updateGain();
}

export function isCafeLofiEnabled() {
  return enabled;
}

export function setCafeLofiDucked(next: boolean) {
  ducked = next;
  updateGain();
}
