"""Private loopback speech worker. One inference per direction per process."""
import base64
from difflib import SequenceMatcher
import io
import os
import re
import wave
from contextlib import asynccontextmanager
from functools import lru_cache
from threading import BoundedSemaphore

import av
import numpy as np
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

PROMPT_PREFIX = {
    "en": "Customer speaking in a shop. Vocabulary: ",
    "vi": "Khách hàng giao tiếp tại cửa hàng. Từ vựng: ",
    "ja": "お店での会話。語彙: ",
    "zh": "商店顾客点单对话。词汇: ",
}

MENU_SLIP_EN = re.compile(
    r"\b(can|could|may)\s+(i|you)\s+(?:please\s+)?see\s+(?:the\s+)?me\s+now\b",
    re.IGNORECASE,
)

FUZZY_SKIP_WORDS = frozenset(
    {
        "want",
        "went",
        "have",
        "with",
        "this",
        "that",
        "from",
        "they",
        "what",
        "when",
        "where",
        "which",
        "please",
        "thank",
        "thanks",
        "more",
        "less",
        "make",
        "take",
        "give",
        "some",
        "good",
        "very",
        "just",
        "like",
        "love",
        "here",
        "there",
        "cold",
        "warm",
        "menu",
        "order",
        "confirm",
        "cancel",
        "small",
        "medium",
        "large",
        "price",
        "much",
        "later",
        "letter",
        "water",
    }
)

TOKEN_EDGE_PUNCT = re.compile(r"^([^\w]*)(.*?)([^\w]*)$")


def snap_hint_terms(text: str, terms: list[str]) -> str:
    """Snap minor STT pronunciation slips to active catalog hint terms without hardcoding items."""
    candidates = [
        term
        for term in terms
        if len(term) >= 4
        and term.lower() not in FUZZY_SKIP_WORDS
        and re.fullmatch(r"[A-Za-z][A-Za-z\s'-]*", term)
    ]
    if not candidates:
        return text

    # Prefer longer multi-word hints before single words.
    candidates.sort(key=lambda item: (-len(item.split()), -len(item)))
    tokens = text.split(" ")

    for hint in candidates:
        hint_words = hint.split()
        hint_len = len(hint_words)
        hint_lower = hint.lower()
        min_ratio = 0.80 if len(hint_lower) <= 5 else 0.76
        i = 0
        while i <= len(tokens) - hint_len:
            window = tokens[i : i + hint_len]
            first_match = TOKEN_EDGE_PUNCT.match(window[0])
            last_match = TOKEN_EDGE_PUNCT.match(window[-1])
            if not first_match or not last_match:
                i += 1
                continue
            leading = first_match.group(1)
            trailing = last_match.group(3)
            inner_words = [
                TOKEN_EDGE_PUNCT.match(tok).group(2) if TOKEN_EDGE_PUNCT.match(tok) else tok
                for tok in window
            ]
            joined_lower = " ".join(inner_words).lower()
            if (
                not joined_lower
                or joined_lower == hint_lower
                or (hint_len == 1 and joined_lower in FUZZY_SKIP_WORDS)
            ):
                i += 1
                continue
            if abs(len(joined_lower) - len(hint_lower)) > max(2, len(hint_lower) // 3):
                i += 1
                continue
            ratio = SequenceMatcher(None, joined_lower, hint_lower).ratio()
            same_initial = joined_lower[0] == hint_lower[0]
            if ratio >= min_ratio and (len(hint_lower) >= 6 or same_initial):
                replacement_words = hint.split()
                replacement_words[0] = leading + replacement_words[0]
                replacement_words[-1] = replacement_words[-1] + trailing
                tokens[i : i + hint_len] = replacement_words
                i += hint_len
                continue
            i += 1

    return " ".join(tokens)


@asynccontextmanager
async def lifespan(_app):
    languages = os.getenv("SPEECH_PRELOAD", "").split()
    if languages:
        if mode != "tts":
            recognizer()
        for language in languages if mode != "stt" else []:
            voice(language)
    yield


app = FastAPI(lifespan=lifespan)
mode = os.getenv("SPEECH_MODE", "both")
if mode not in ("stt", "tts", "both"):
    raise ValueError("Invalid SPEECH_MODE")
stt = BoundedSemaphore(1)
tts = BoundedSemaphore(1)


class Input(BaseModel):
    locale: str = Field(max_length=35)

    def language(self):
        code = self.locale.split("-")[0].lower()
        if code not in ("en", "vi", "ja", "zh"):
            raise HTTPException(422)
        return code


class Recording(Input):
    audio: str = Field(max_length=1400000)
    hints: str | None = Field(default=None, max_length=600)


class Reply(Input):
    text: str = Field(min_length=1, max_length=5000)


def parse_hints(hints: str | None) -> list[str]:
    if not hints:
        return []
    seen: set[str] = set()
    terms: list[str] = []
    for raw in hints.split(","):
        cleaned = re.sub(r"\s+", " ", raw).strip()
        if not cleaned:
            continue
        key = cleaned.lower()
        if key not in seen:
            seen.add(key)
            terms.append(cleaned)
    return terms


def build_initial_prompt(lang: str, hints: str | None) -> str | None:
    terms = parse_hints(hints)
    if not terms:
        return None
    prefix = PROMPT_PREFIX.get(lang, PROMPT_PREFIX["en"])
    # Lowercase terms in prompt to avoid biasing Whisper toward Title-Case output.
    vocab = ", ".join(term.lower() for term in terms)
    return f"{prefix}{vocab}."


def normalize_transcript(text: str, lang: str, hints: str | None) -> str:
    cleaned = re.sub(r"\s+", " ", text).strip()
    if not cleaned:
        return ""
    terms = parse_hints(hints)
    hint_keys = {term.lower() for term in terms}
    if lang == "en":
        if "menu" in hint_keys:
            cleaned = MENU_SLIP_EN.sub(r"\1 I see the menu", cleaned)
        cleaned = snap_hint_terms(cleaned, terms)
    return cleaned


@lru_cache(maxsize=1)
def recognizer():
    from faster_whisper import WhisperModel

    threads = max(1, int(os.getenv("WHISPER_CPU_THREADS", "4")))
    return WhisperModel(
        os.getenv("WHISPER_MODEL", "base"),
        device="cpu",
        compute_type="int8",
        cpu_threads=threads,
    )


@lru_cache(maxsize=2)
def voice(lang):
    from TTS.api import TTS

    defaults = {
        "en": "tts_models/en/ljspeech/tacotron2-DDC",
        "ja": "tts_models/ja/kokoro/tacotron2-DDC",
        "zh": "tts_models/zh-CN/baker/tacotron2-DDC-GST",
    }
    name = os.getenv("TTS_" + lang.upper(), defaults.get(lang))
    if not name:
        raise HTTPException(503, "Voice not configured")
    return TTS(model_name=name, progress_bar=False)


def samples(encoded):
    pieces = []
    count = 0
    try:
        raw = base64.b64decode(encoded, validate=True)
        fmt = "webm" if raw.startswith(b"\x1aE\xdf\xa3") else "ogg"
        if fmt == "ogg" and not raw.startswith(b"OggS"):
            raise ValueError
        with av.open(io.BytesIO(raw), format=fmt) as container:
            convert = av.AudioResampler(format="flt", layout="mono", rate=16000)
            for frame in container.decode(audio=0):
                for mono in convert.resample(frame):
                    count += mono.samples
                    if count > 16 * 16000:
                        raise ValueError
                    pieces.append(mono.to_ndarray().flatten())
        if not pieces:
            raise ValueError
        return np.concatenate(pieces)
    except (ValueError, IndexError, av.error.FFmpegError) as exc:
        raise HTTPException(422, "Invalid recording") from exc


@app.post("/transcribe")
def transcribe(data: Recording):
    lang = data.language()
    if mode == "tts":
        raise HTTPException(404)
    if not stt.acquire(False):
        raise HTTPException(429)
    try:
        audio = samples(data.audio)
        beam_size = max(1, int(os.getenv("WHISPER_BEAM_SIZE", "2")))
        prompt = build_initial_prompt(lang, data.hints)
        hotwords = ", ".join(term.lower() for term in parse_hints(data.hints)) or None
        segments, _ = recognizer().transcribe(
            audio,
            language=lang,
            vad_filter=True,
            beam_size=beam_size,
            condition_on_previous_text=False,
            without_timestamps=True,
            initial_prompt=prompt,
            hotwords=hotwords,
        )
        raw_text = "".join(segment.text for segment in segments)
        return {"value": normalize_transcript(raw_text, lang, data.hints)}
    finally:
        stt.release()


@app.post("/synthesize")
def synthesize(data: Reply):
    lang = data.language()
    if mode == "stt":
        raise HTTPException(404)
    if not tts.acquire(False):
        raise HTTPException(429)
    try:
        model = voice(lang)
        audio = model.tts(text=data.text, split_sentences=False)
        output = io.BytesIO()
        with wave.open(output, "wb") as wav:
            wav.setnchannels(1)
            wav.setsampwidth(2)
            wav.setframerate(model.synthesizer.output_sample_rate)
            wav.writeframes((np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes())
        return {"value": base64.b64encode(output.getvalue()).decode()}
    finally:
        tts.release()
