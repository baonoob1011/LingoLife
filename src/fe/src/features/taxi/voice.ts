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

function scoreVoice(
  voice: SpeechSynthesisVoice,
  options: SpeakOptions,
): number | null {
  const lang = options.lang ?? "en-US";
  const prefix = lang.split("-")[0].toLowerCase();
  if (!voice.lang.toLowerCase().startsWith(prefix)) return null;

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

function findBestVoice(
  voices: SpeechSynthesisVoice[],
  options: SpeakOptions,
  localOnly: boolean,
) {
  let best: SpeechSynthesisVoice | undefined;
  let bestScore = -Infinity;
  for (const voice of voices) {
    if (localOnly && !voice.localService) continue;
    const score = scoreVoice(voice, options);
    if (score !== null && score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }
  return best;
}

function pickVoice(options: SpeakOptions, localOnly = false) {
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return undefined;

  const exact = findBestVoice(voices, options, localOnly);
  if (exact) return exact;

  // Fall back to English or any available voice when the requested locale has
  // no installed OS/browser voice (e.g. vi-VN on Windows Chrome).
  if (!(options.lang ?? "en-US").toLowerCase().startsWith("en")) {
    const english = findBestVoice(
      voices,
      { ...options, lang: "en-US" },
      localOnly,
    );
    if (english) return english;
  }

  const pool = localOnly ? voices.filter((v) => v.localService) : voices;
  return pool.find((v) => v.default) ?? pool[0] ?? voices[0];
}

let pendingVoicesHandler: (() => void) | null = null;
let pendingVoicesTimer: number | null = null;
let pendingSpeakTimer: number | null = null;
let startWatchdogTimer: number | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let speakSessionId = 0;
let remoteVoiceFailed = false;

function clearPendingVoices() {
  if (pendingVoicesTimer !== null) {
    window.clearTimeout(pendingVoicesTimer);
    pendingVoicesTimer = null;
  }
  if (pendingSpeakTimer !== null) {
    window.clearTimeout(pendingSpeakTimer);
    pendingSpeakTimer = null;
  }
  if (startWatchdogTimer !== null) {
    window.clearTimeout(startWatchdogTimer);
    startWatchdogTimer = null;
  }
  if (!pendingVoicesHandler || !window.speechSynthesis) return;
  window.speechSynthesis.removeEventListener(
    "voiceschanged",
    pendingVoicesHandler,
  );
  pendingVoicesHandler = null;
}

export function stopSpeaking() {
  speakSessionId += 1;
  clearPendingVoices();
  if (activeUtterance) {
    activeUtterance.onstart = null;
    activeUtterance.onend = null;
    activeUtterance.onerror = null;
    activeUtterance = null;
  }
  window.speechSynthesis?.cancel();
  setCafeLofiDucked(false);
}

export function speak(text: string, options: SpeakOptions = {}) {
  if (!window.speechSynthesis || !text.trim()) return;
  const session = ++speakSessionId;
  clearPendingVoices();

  const enqueue = (localOnly: boolean) => {
    if (session !== speakSessionId) return;
    const synth = window.speechSynthesis;
    const line = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(options, localOnly);
    line.lang = voice?.lang ?? options.lang ?? "en-US";
    line.rate = options.rate ?? 0.96;
    line.volume = Math.max(0.05, Math.min(1, options.volume ?? 1));
    if (voice) line.voice = voice;

    let started = false;
    const clearWatchdog = () => {
      if (startWatchdogTimer !== null) {
        window.clearTimeout(startWatchdogTimer);
        startWatchdogTimer = null;
      }
    };

    activeUtterance = line;
    line.onstart = () => {
      if (session !== speakSessionId) return;
      started = true;
      clearWatchdog();
      setCafeLofiDucked(true);
    };
    line.onend = () => {
      if (session !== speakSessionId) return;
      clearWatchdog();
      if (activeUtterance === line) activeUtterance = null;
      setCafeLofiDucked(false);
      options.onEnd?.();
    };
    line.onerror = (event) => {
      if (session !== speakSessionId) return;
      clearWatchdog();
      if (activeUtterance === line) activeUtterance = null;
      setCafeLofiDucked(false);
      if (
        !localOnly &&
        voice &&
        !voice.localService &&
        event.error !== "canceled" &&
        event.error !== "interrupted"
      ) {
        remoteVoiceFailed = true;
        enqueue(true);
        return;
      }
      options.onEnd?.();
    };

    const startSpeech = () => {
      if (session !== speakSessionId) return;
      if (synth.paused) synth.resume();
      synth.speak(line);
      if (!localOnly && voice && !voice.localService) {
        startWatchdogTimer = window.setTimeout(() => {
          startWatchdogTimer = null;
          if (session !== speakSessionId || started) return;
          remoteVoiceFailed = true;
          synth.cancel();
          enqueue(true);
        }, 1200);
      }
    };

    if (synth.speaking || synth.pending) {
      synth.cancel();
      pendingSpeakTimer = window.setTimeout(() => {
        pendingSpeakTimer = null;
        startSpeech();
      }, 40);
      return;
    }
    startSpeech();
  };

  if (window.speechSynthesis.getVoices().length > 0) {
    enqueue(remoteVoiceFailed);
    return;
  }
  pendingVoicesHandler = () => {
    clearPendingVoices();
    enqueue(remoteVoiceFailed);
  };
  window.speechSynthesis.addEventListener(
    "voiceschanged",
    pendingVoicesHandler,
  );
  pendingVoicesTimer = window.setTimeout(() => {
    clearPendingVoices();
    enqueue(remoteVoiceFailed);
  }, 250);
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
