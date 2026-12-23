import { useState } from "react";
import { enableSound, player, videoId } from "../../engine/cinema/media";
import { setCinema, useCinema } from "../../engine/cinema/state";
export function Remote() {
  const { room, movies, retry, status } = useCinema();
  const [url, input] = useState("");
  const [message, report] = useState("");
  return (
    <>
      <h2>{useCinema.getState().local?.name ?? movies[room].title}</h2>
      <p>{status}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const id = videoId(url);
          if (!id) return report("Enter a valid YouTube link or video ID.");
          report("");
          setCinema({
            movies: movies.map((m, i) =>
              i === room ? { ...m, id, title: id } : m,
            ),
            playing: false,
            status: "Loading…",
          });
          if (player) player.loadVideoById(id);
          else setCinema({ retry: retry + 1 });
        }}
      >
        <input
          aria-label="YouTube link"
          placeholder="YouTube URL or video ID"
          value={url}
          onChange={(e) => input(e.target.value)}
        />
        <button>Load</button>
      </form>
      <details>
        <summary>Authorized local video</summary>
        <input
          aria-label="Local video"
          type="file"
          accept="video/mp4,video/webm"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file && ["video/mp4", "video/webm"].includes(file.type))
              setCinema({ local: file, playing: false });
            else report("Choose MP4 or WebM.");
          }}
        />
        <button onClick={() => setCinema({ local: undefined })}>
          Back to YouTube
        </button>
      </details>
      <p role="status">{message}</p>
      <button onClick={() => player?.playVideo()}>Play</button>
      <button onClick={() => player?.pauseVideo()}>Pause</button>
      {[-10, 10].map((v) => (
        <button
          key={v}
          onClick={() =>
            player?.seekTo(Math.max(0, player.getCurrentTime() + v), true)
          }
        >
          {v > 0 ? "+" : ""}
          {v}s
        </button>
      ))}
      <p>
        Volume{" "}
        <input
          aria-label="Volume"
          type="range"
          defaultValue={80}
          onChange={(e) => player?.setVolume(+e.target.value)}
        />
      </p>
      <button onClick={() => player?.mute()}>Mute</button>
      <button onClick={enableSound}>Unmute</button>
      <button
        onClick={() => {
          player?.loadModule?.("captions");
          player?.setOption("captions", "track", { languageCode: "en" });
          report(
            "English requested where available. Use CC on the screen for other tracks.",
          );
        }}
      >
        English CC
      </button>
      <button
        onClick={() => {
          player?.setOption("captions", "track", {});
          player?.unloadModule?.("captions");
        }}
      >
        CC off
      </button>
      <button onClick={() => setCinema({ retry: retry + 1 })}>Reconnect</button>
    </>
  );
}
