export function speak(text: string) {
  if (!window.speechSynthesis) return;
  const line = new SpeechSynthesisUtterance(text);
  line.lang = "en-US";
  line.rate = 0.93;
  const voice = speechSynthesis
    .getVoices()
    .find(
      (v) => v.lang === "en-US" && /Zira|Samantha|Female|Aria/.test(v.name),
    );
  if (voice) line.voice = voice;
  speechSynthesis.cancel();
  speechSynthesis.speak(line);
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
    status("");
    done(e.results[0][0].transcript);
  };
  mic.onend = () => {
    if (!received) status("No speech detected. Try again or type.");
  };
  mic.onerror = () => status("Microphone unavailable. Type your answer.");
  status("Listening…");
  mic.start();
}
