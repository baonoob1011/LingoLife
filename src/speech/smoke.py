"""Run manually with the worker dependencies. Downloads the configured models."""
import base64
import io

import av

import app


def check_voice():
    reply = app.Reply(text="Can I have a coffee please?", locale="en-US")
    wav = base64.b64decode(app.synthesize(reply)["value"])
    print("WAV bytes", len(wav), flush=True)
    buf = io.BytesIO()
    with av.open(io.BytesIO(wav)) as source, av.open(buf, "w", format="webm") as out:
        stream = out.add_stream("libopus", rate=48000)
        for frame in source.decode(audio=0):
            frame.pts = None
            out.mux(stream.encode(frame))
        out.mux(stream.encode(None))

    clip = app.Recording(locale=reply.locale, audio=base64.b64encode(buf.getvalue()).decode())
    text = app.transcribe(clip)["value"]
    print(text)
    if "coffee" not in text.lower():
        raise ValueError("Expected coffee in transcript")


if __name__ == "__main__":
    check_voice()
