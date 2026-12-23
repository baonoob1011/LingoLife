import { setCafeLofiDucked } from "../../engine/lofi";

export type SpeakOptions = {
  gender?: "male" | "female";
  rate?: number;
  lang?: string;
  volume?: number;
  onEnd?: () => void;
};

const MALE_VOICE =
  /\b(andrew|guy|brian|christopher|eric|steffan|roger|daniel|alex|ryan|davis|tony|jason|male)\b/i;
const FEMALE_VOICE =
  /\b(aria|jenny|ava|emma|michelle|ana|sonia|libby|samantha|victoria|karen|female)\b/i;
const NATURAL_VOICE = /online.*natural|natural|neural|google (us|uk) english/i;
const LEGACY_VOICE = /\b(zira|david|mark|hazel|george|susan|desktop)\b/i;

function scoreVoice(voice: SpeechSynthesisVoice, options: SpeakOptions) {
  const lang = options.lang ?? "en-US";
  const prefix = lang.split("-")[0].toLowerCase();
  if (!voice.lang.toLowerCase().startsWith(prefix)) return -1;

  let score = voice.lang.toLowerCase() === lang.toLowerCase() ? 20 : 10;
  if (NATURAL_VOICE.test(voice.name)) score += 60;
  if (LEGACY_VOICE.test(voice.name)) score -= 40;
  if (!voice.localService) score += 15;

  if (options.gender === "male") {
    if (MALE_VOICE.test(voice.name)) score += 35;
    if (FEMALE_VOICE.test(voice.name)) score -= 25;
  } else if (options.gender === "female") {
    if (FEMALE_VOICE.test(voice.name)) score += 35;
    if (MALE_VOICE.test(voice.name)) score -= 25;
  }
  return score;
}

function pickVoice(options: SpeakOptions) {
  const voices = window.speechSynthesis.getVoices();
  let best: SpeechSynthesisVoice | undefined;
  let bestScore = -1;
  for (const voice of voices) {
    const score = scoreVoice(voice, options);
    if (score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }
  return best;
}

let pendingVoicesHandler: (() => void) | null = null;

function clearPendingVoices() {
  if (!pendingVoicesHandler || !window.speechSynthesis) return;
  window.speechSynthesis.removeEventListener(
    "voiceschanged",
    pendingVoicesHandler,
  );
  pendingVoicesHandler = null;
}

export function stopSpeaking() {
  clearPendingVoices();
  window.speechSynthesis?.cancel();
  setCafeLofiDucked(false);
}

export function speak(text: string, options: SpeakOptions = {}) {
  if (!window.speechSynthesis || !text.trim()) return;
  clearPendingVoices();
  const run = () => {
    const line = new SpeechSynthesisUtterance(text);
    line.lang = options.lang ?? "en-US";
    line.rate = options.rate ?? 0.96;
    line.volume = Math.max(0.05, Math.min(1, options.volume ?? 1));
    const voice = pickVoice(options);
    if (voice) line.voice = voice;
    line.onstart = () => setCafeLofiDucked(true);
    line.onend = () => {
      setCafeLofiDucked(false);
      options.onEnd?.();
    };
    line.onerror = () => setCafeLofiDucked(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(line);
  };

  if (window.speechSynthesis.getVoices().length > 0) {
    run();
    return;
  }
  pendingVoicesHandler = () => {
    clearPendingVoices();
    run();
  };
  window.speechSynthesis.addEventListener(
    "voiceschanged",
    pendingVoicesHandler,
  );
  run();
}

type Recognizer = {
  lang: string;
  start: () => void;
  onresult: (e: { results: { transcript: string }[][] }) => void;
  onerror: () => void;
  onend: () => void;
};

export function listen(done: (s: string) => void, status: (s: string) => void) {
  const w = window as Window & {
    webkitSpeechRecognition?: new () => Recognizer;
    SpeechRecognition?: new () => Recognizer;
  };
  const Speech = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Speech) {
    status("Speech recognition unavailable. Type your answer.");
    return;
  }
  window.speechSynthesis?.cancel();
  const mic = new Speech();
  mic.lang = "en-US";
  let received = false;
  mic.onresult = (e) => {
    received = true;
    setCafeLofiDucked(false);
    status("");
    done(e.results[0][0].transcript);
  };
  mic.onend = () => {
    setCafeLofiDucked(false);
    if (!received) status("No speech detected. Try again or type.");
  };
  mic.onerror = () => {
    setCafeLofiDucked(false);
    status("Microphone unavailable. Type your answer.");
  };
  setCafeLofiDucked(true);
  status("Listening…");
  mic.start();
}
