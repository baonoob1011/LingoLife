# Local staff speech

Run from src/speech on the same machine as Spring Boot. Use Python 3.10 and uv.

```powershell
$env:SPEECH_PRELOAD = "en"
uv run --python 3.10 --with-requirements requirements.txt uvicorn app:app --host 127.0.0.1 --port 8091
```

Set SPEECH_URL=http://127.0.0.1:8091 in the Spring Boot run configuration, restart and sign in again to refresh SPEECH_USE. The worker has no independent authentication. Keep it on loopback. Use localhost or HTTPS in the browser.

Open staff chat with an empty draft. Speak, then Finish within 15 seconds. Edit the transcript and press Ask. Listen plays a staff reply. Recording requires WebM or Ogg Opus. Text remains usable without the worker.

[SYSTRAN/faster-whisper](https://github.com/SYSTRAN/faster-whisper) uses WHISPER_MODEL (default multilingual base, CPU int8). In one local synthetic English smoke comparison, warm transcription was 5.24 seconds with small and 1.58 seconds with base. Both recognized the expected word. This is one sample, not a broad accuracy or latency benchmark. [Coqui TTS](https://github.com/idiap/coqui-ai-TTS) uses single-speaker TTS_EN, TTS_JA and TTS_ZH defaults in app.py. For noncommercial practice only, set TTS_VI=tts_models/vie/fairseq/vits before launching the worker if the [MMS license](https://huggingface.co/facebook/mms-tts-vie) suits your use. Otherwise configure an approved Vietnamese model. Check each voice license separately.

Weights download on first use. To preload English before starting, run

```powershell
uv run --python 3.10 --with-requirements requirements.txt python -B -c "import app; app.recognizer(); app.voice('en')"
```

A first download may exceed the Spring timeout. Retry after download. Only one inference runs at a time. No recording is stored by this worker.

Round-trip smoke check with English synthetic audio: `uv run --python 3.10 --with-requirements requirements.txt python -B smoke.py`.

## Independent production processes

Use two terminals in src/speech. Start one process per direction initially.
Keep listeners private. Spring is the authenticated entry point.

```powershell
$env:SPEECH_MODE = "stt"
uv run --python 3.10 --with-requirements requirements.txt uvicorn app:app --host 127.0.0.1 --port 8091
```

```powershell
$env:SPEECH_MODE = "tts"
uv run --python 3.10 --with-requirements requirements.txt uvicorn app:app --host 127.0.0.1 --port 8092
```

Set STT_URL=http://127.0.0.1:8091 and TTS_URL=http://127.0.0.1:8092 on Spring and restart. SPEECH_URL remains the combined worker fallback. Each process accepts one job per direction. Increase STT_CONCURRENCY or TTS_CONCURRENCY only behind a private pool of independent workers. STT_QUEUE_CAPACITY and TTS_QUEUE_CAPACITY default to 8 each. SPEECH_QUEUE_WAIT_MS defaults to 2500. Excess speech returns HTTP 429. Retry after a pause or use text.

Ollama runs as a separate process. The Spring gateway accepts bounded dialogue fields, owns cache and admission and only contacts loopback NPC_OLLAMA_URL. For a separate GPU host use a private authenticated tunnel terminating on loopback. NPC_CONCURRENCY defaults to 1, NPC_QUEUE_CAPACITY to 12 and NPC_OLLAMA_QUEUE_WAIT_MS to 2500 per acquisition. Knowledge fallback bypasses further generation. AI_ACCOUNT_RPM defaults to 60 combined requests per account per minute per JVM. Multi-replica deployments need shared ingress quotas. Search logs for stage, elapsedUs, waitUs, depth, cache, fallback and status. Depth includes the arriving request before rejection.

Before raising limits replay 100 distinct authenticated accounts on staging, separately for text, speech and mixed traffic. Report warm and cold p50/p95, successful model responses, fallback and 429 counts separately. Gate tests alone do not establish inference throughput.

## Separate AI gateway deployment

Run the relay on the GPU machine. Map the relay port to Spring loopback via an authenticated tunnel on separate hosts. Never expose the relay or raw Ollama port publicly.

```powershell
$env:OLLAMA_UPSTREAM = "http://127.0.0.1:11434"
$env:NPC_OLLAMA_MODEL = "qwen3:1.7b"
$env:AI_GATEWAY_PORT = "8093"
python ai_gateway.py
```

Set NPC_OLLAMA_URL=http://127.0.0.1:8093/api/chat on Spring for this topology. Without this override local development keeps direct Ollama access. The relay caps request/response bytes, model, context and output and forwards no browser credentials. Align NPC_CONCURRENCY across gateway and Spring. The relay rejects excess work from multiple API instances without a second waiting queue.
