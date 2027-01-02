import { useCallback, useEffect, useRef, useState } from "react";
import type { CafeCatalogData } from "../../../contracts/cafeCatalog";
import { setCafeLofiDucked } from "../../../engine/lofi";
import { ApiError, apiFetch } from "../../../infrastructure/apiClient";
import { speak, stopSpeaking } from "../../taxi";
import { buildSpeechHints } from "../utils/speechHints";

type BrowserSpeechRecognitionEvent = {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }>;
};

type BrowserSpeechRecognitionErrorEvent = {
  error?: string;
};

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
};

type BrowserSpeechRecognitionCtor = new () => BrowserSpeechRecognition;

let backendSpeechUnavailable = false;
const MAX_AUDIO_CACHE_ENTRIES = 64;
const synthesizedAudioCache = new Map<string, string>();

function getCachedAudio(locale: string, text: string): string | undefined {
  return synthesizedAudioCache.get(
    `${locale.toLowerCase()}:${text.trim().toLowerCase()}`,
  );
}

function setCachedAudio(locale: string, text: string, base64Wav: string): void {
  const key = `${locale.toLowerCase()}:${text.trim().toLowerCase()}`;
  if (synthesizedAudioCache.size >= MAX_AUDIO_CACHE_ENTRIES) {
    const oldestKey = synthesizedAudioCache.keys().next().value;
    if (oldestKey !== undefined) {
      synthesizedAudioCache.delete(oldestKey);
    }
  }
  synthesizedAudioCache.set(key, base64Wav);
}

function getBrowserSpeechRecognition(): BrowserSpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    SpeechRecognition?: BrowserSpeechRecognitionCtor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function isSpeechServiceUnavailable(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status >= 500 || error.status === 404 || error.status === 403)
  );
}

function encode(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function useStaffSpeech(
  locale: string,
  setDraft: (text: string) => void,
  catalog: CafeCatalogData | null,
) {
  const [phase, setPhase] = useState<
    "idle" | "opening" | "recording" | "processing" | "playing"
  >("idle");
  const [warning, setWarning] = useState("");
  const [speakingText, setSpeakingText] = useState<string | null>(null);
  const active = useRef<AbortController | null>(null);
  const recording = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const stop = useCallback(() => {
    active.current?.abort();
    active.current = null;
    recording.current = null;
    if (recognitionRef.current) {
      recognitionRef.current.onstart = null;
      recognitionRef.current.onresult = null;
      recognitionRef.current.onerror = null;
      recognitionRef.current.onend = null;
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore already-stopped recognition instances.
      }
      recognitionRef.current = null;
    }
    stopSpeaking();
    setCafeLofiDucked(false);
    setSpeakingText(null);
    setPhase("idle");
  }, []);

  useEffect(
    () => () => {
      active.current?.abort();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup abort errors.
        }
        recognitionRef.current = null;
      }
      stopSpeaking();
      setCafeLofiDucked(false);
    },
    [locale],
  );

  const speakWithBrowserFallback = useCallback(
    (text: string, signal: AbortSignal): boolean => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return false;
      }
      signal.addEventListener("abort", () => stopSpeaking(), { once: true });
      setSpeakingText(text);
      setPhase("playing");
      speak(text, {
        lang: locale || "en-US",
        onEnd: () => {
          if (!signal.aborted) {
            active.current = null;
            setSpeakingText(null);
            setPhase("idle");
          }
        },
      });
      return true;
    },
    [locale],
  );

  const transcribeWithBrowserFallback = useCallback(
    (signal: AbortSignal): boolean => {
      const SpeechCtor = getBrowserSpeechRecognition();
      if (!SpeechCtor) return false;

      const recognition = new SpeechCtor();
      recognition.lang = locale || "en-US";
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;

      let captured = "";
      let settled = false;

      const cleanup = () => {
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
        }
        setCafeLofiDucked(false);
      };

      const timer = window.setTimeout(() => {
        if (!settled) {
          try {
            recognition.stop();
          } catch {
            // Ignore stop after end.
          }
        }
      }, 15000);

      signal.addEventListener(
        "abort",
        () => {
          settled = true;
          window.clearTimeout(timer);
          cleanup();
          try {
            recognition.abort();
          } catch {
            // Ignore abort errors.
          }
        },
        { once: true },
      );

      recognition.onstart = () => {
        if (signal.aborted) return;
        setCafeLofiDucked(true);
        setPhase("recording");
      };

      recognition.onresult = (event) => {
        if (signal.aborted) return;
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i += 1) {
          const chunk = event.results[i]?.[0]?.transcript?.trim();
          if (chunk) parts.push(chunk);
        }
        const merged = parts.join(" ").trim();
        if (merged) {
          captured = merged.slice(0, 500);
          setDraft(captured);
        }
      };

      recognition.onerror = (event) => {
        if (signal.aborted || settled) return;
        settled = true;
        window.clearTimeout(timer);
        cleanup();
        active.current = null;
        setPhase("idle");
        if (
          event.error === "not-allowed" ||
          event.error === "service-not-allowed"
        ) {
          setWarning(
            "Microphone permission denied. Allow mic access in your browser.",
          );
        } else if (event.error === "audio-capture") {
          setWarning("No microphone found. Check your audio input device.");
        } else if (event.error === "no-speech") {
          setWarning("No speech detected. Try speaking again or type.");
        } else if (event.error !== "aborted") {
          setWarning(
            "Could not transcribe. Check microphone access or type your question.",
          );
        }
      };

      recognition.onend = () => {
        if (signal.aborted || settled) return;
        settled = true;
        window.clearTimeout(timer);
        cleanup();
        active.current = null;
        setPhase("idle");
        if (!captured) {
          setWarning("No speech detected. Try speaking again or type.");
        }
      };

      try {
        setCafeLofiDucked(true);
        recognition.start();
        setPhase("recording");
        return true;
      } catch {
        window.clearTimeout(timer);
        cleanup();
        return false;
      }
    },
    [locale, setDraft],
  );

  const run = useCallback(
    async (text?: string) => {
      stop();
      const control = new AbortController();
      active.current = control;
      const { signal } = control;
      setWarning("");
      setSpeakingText(text ? text : null);
      setPhase(text ? "processing" : "opening");

      const playWavBase64 = async (base64Wav: string) => {
        const player = new Audio("data:audio/wav;base64," + base64Wav);
        const cleanupAudio = () => {
          player.pause();
          setCafeLofiDucked(false);
        };
        signal.addEventListener("abort", cleanupAudio, { once: true });
        player.onended = () => {
          setCafeLofiDucked(false);
          if (!signal.aborted) stop();
        };
        player.onerror = () => {
          setCafeLofiDucked(false);
          if (
            !signal.aborted &&
            (!text || !speakWithBrowserFallback(text, signal))
          ) {
            stop();
            setWarning("Playback unavailable.");
          }
        };
        setCafeLofiDucked(true);
        await player.play();
        if (!signal.aborted) setPhase("playing");
      };

      if (text) {
        const cachedWav = getCachedAudio(locale, text);
        if (cachedWav) {
          try {
            await playWavBase64(cachedWav);
            return;
          } catch {
            // Fall through to live TTS or browser fallback if cached playback fails.
          }
        }
      }

      if (backendSpeechUnavailable) {
        if (text && speakWithBrowserFallback(text, signal)) {
          return;
        }
        if (!text && transcribeWithBrowserFallback(signal)) {
          return;
        }
      }

      try {
        let audio: string | undefined;
        if (!text) {
          const mimeType = [
            "audio/webm;codecs=opus",
            "audio/ogg;codecs=opus",
          ].find((t) => MediaRecorder.isTypeSupported(t));
          if (!mimeType) throw Error();
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
          });
          const release = () => stream.getTracks().forEach((t) => t.stop());
          if (signal.aborted) {
            release();
            return;
          }
          signal.addEventListener("abort", release, { once: true });
          const recorder = new MediaRecorder(stream, {
            mimeType,
            audioBitsPerSecond: 48000,
          });
          recording.current = recorder;
          const blob = await new Promise<Blob>((resolve, reject) => {
            const parts: Blob[] = [];
            recorder.ondataavailable = (e) => parts.push(e.data);
            recorder.onerror = () => reject(Error());
            recorder.onstop = () => {
              release();
              resolve(new Blob(parts));
            };
            recorder.start();
            setPhase("recording");
            const timer = window.setTimeout(() => {
              if (recorder.state === "recording") recorder.stop();
            }, 15000);
            recorder.addEventListener("stop", () => clearTimeout(timer));
            signal.addEventListener("abort", () => clearTimeout(timer), {
              once: true,
            });
          });
          if (signal.aborted) return;
          setPhase("processing");
          audio = await encode(blob);
        }
        const response = await apiFetch<{ value: string }>(
          text ? "/api/speech/synthesize" : "/api/speech/transcribe",
          {
            method: "POST",
            signal,
            body: JSON.stringify({
              locale,
              text,
              audio,
              hints: text ? undefined : buildSpeechHints(catalog, locale),
            }),
          },
        );
        if (signal.aborted) return;
        if (!response?.value?.trim()) throw Error();
        if (!text) {
          setDraft(response.value.slice(0, 500));
          stop();
          return;
        }
        setCachedAudio(locale, text, response.value);
        await playWavBase64(response.value);
      } catch (error) {
        if (!signal.aborted) {
          if (isSpeechServiceUnavailable(error)) {
            backendSpeechUnavailable = true;
          }
          if (text && speakWithBrowserFallback(text, signal)) {
            return;
          }
          if (
            !text &&
            backendSpeechUnavailable &&
            getBrowserSpeechRecognition()
          ) {
            stop();
            setWarning(
              "Local voice server is offline — switched to browser mic. Click Speak again.",
            );
            return;
          }
          stop();
          setWarning(
            text
              ? "Voice unavailable. Read the reply above."
              : "Could not transcribe. Check microphone access or type your question.",
          );
        }
      }
    },
    [
      catalog,
      locale,
      setDraft,
      speakWithBrowserFallback,
      stop,
      transcribeWithBrowserFallback,
    ],
  );

  return {
    phase,
    warning,
    speakingText,
    stop,
    run,
    finish: () => {
      if (recording.current?.state === "recording") recording.current.stop();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore stop errors when already ended.
        }
      }
    },
  };
}
