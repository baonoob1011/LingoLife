let context: AudioContext | undefined;
let engine: OscillatorNode | undefined;
let gain: GainNode | undefined;
export function enable() {
  if (!window.AudioContext) return;
  if (!context) {
    context = new AudioContext();
    engine = context.createOscillator();
    engine.type = "triangle";
    gain = context.createGain();
    gain.gain.value = 0;
    engine.connect(gain).connect(context.destination);
    engine.start();
  }
  void context.resume();
}
export function motor(speed: number, near: boolean) {
  if (!engine || !gain) return;
  engine.frequency.value = 39 + speed * 9;
  gain.gain.value = near ? 0.038 : 0;
}
export function sound(horn = false) {
  if (!context) return;
  const osc = context.createOscillator(),
    g = context.createGain(),
    t = context.currentTime;
  osc.type = "triangle";
  osc.frequency.value = horn ? 395 : 160;
  if (!horn) osc.frequency.exponentialRampToValueAtTime(35, t + 0.22);
  g.gain.value = 0.18;
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
  osc.connect(g).connect(context.destination);
  osc.start();
  osc.stop(t + 0.3);
}
