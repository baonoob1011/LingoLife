import { setCinema, useCinema } from "./state";
export function videoId(raw: string) {
  const value = raw.trim(),
    valid = /^[\w-]{11}$/;
  if (valid.test(value)) return value;
  try {
    const u = new URL(value);
    if (!["https:", "http:"].includes(u.protocol) || u.username || u.password)
      return "";
    const host = u.hostname.replace(/^(www\.|m\.)/, "");
    const id =
      host === "youtu.be"
        ? u.pathname.slice(1)
        : host === "youtube.com" || host === "youtube-nocookie.com"
          ? u.pathname === "/watch"
            ? u.searchParams.get("v")
            : u.pathname.match(/^\/(shorts|embed)\/([\w-]+)\/?$/)?.[2]
          : "";
    return id && valid.test(id) ? id : "";
  } catch {
    return "";
  }
}

type Player = {
  destroy(): void;
  playVideo(): void;
  pauseVideo(): void;
  isMuted(): boolean;
  mute(): void;
  unMute(): void;
  setVolume(v: number): void;
  seekTo(s: number, allow: boolean): void;
  getCurrentTime(): number;
  getVideoData(): { title?: string };
  loadVideoById(id: string): void;
  loadModule?(id: string): void;
  unloadModule?(id: string): void;
  setOption(module: string, key: string, value: object): void;
};

type API = { Player: new (node: HTMLElement, options: object) => Player };
declare global {
  interface Window {
    YT?: API;

    onYouTubeIframeAPIReady?: () => void;
  }
}
let pending: Promise<API> | undefined;
function youtube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  return (pending ??= new Promise<API>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      pending = undefined;
      script.remove();
      reject(Error("YouTube unavailable"));
    };
    const timer = setTimeout(fail, 15000);
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      resolve(window.YT!);
    };
    script.onerror = () => {
      clearTimeout(timer);
      fail();
    };
    script.src = "https://www.youtube.com/iframe_api";
    document.head.append(script);
  }));
}
export let player: Player | undefined;
export function enableSound() {
  player?.unMute();
  if (useCinema.getState().status === "Enable sound")
    setCinema({ status: "Playing" });
}

export function connect(node: HTMLElement, room: number) {
  let mutedRetry = false;
  let active = true,
    instance: Player | undefined;
  const status = (status: string, playing = false) => {
    if (active) setCinema({ status, playing });
  };
  const timeout = setTimeout(
    () => status("Network timeout · P to retry"),
    22000,
  );
  status("Connecting to YouTube…");
  youtube()
    .then((api) => {
      if (!active) return;
      instance = new api.Player(node, {
        width: 1280,
        height: 720,
        videoId: useCinema.getState().movies[room].id,
        playerVars: {
          playsinline: 1,
          origin: location.origin,
          cc_lang_pref: "en",
          cc_load_policy: 1,
          controls: 1,
        },
        events: {
          onReady: ({ target }: { target: Player }) => {
            if (!active) return;
            clearTimeout(timeout);
            player = target;
            status("Starting…");
            target.playVideo();
          },
          onAutoplayBlocked: () => {
            if (!active || !instance) return;
            if (mutedRetry) {
              status("Press P and choose Play");
              return;
            }
            mutedRetry = true;
            instance.mute();
            instance.playVideo();
          },
          onError: ({ data }: { data: number }) => {
            clearTimeout(timeout);
            status(
              [101, 150].includes(data)
                ? "Embedding disabled · choose another movie"
                : "Unavailable video (" + data + ") · P to change",
            );
          },
          onStateChange: ({
            data,
            target,
          }: {
            data: number;
            target: Player;
          }) => {
            if (!active) return;
            if (data === 1 && mutedRetry && !target.isMuted())
              mutedRetry = false;
            const title = target.getVideoData()?.title;
            if (title)
              setCinema({
                movies: useCinema
                  .getState()
                  .movies.map((m, i) => (i === room ? { ...m, title } : m)),
              });
            status(
              data === 1
                ? mutedRetry
                  ? "Enable sound"
                  : "Playing"
                : data === 0
                  ? "Thanks for watching! Please use the exits."
                  : data === 3
                    ? "Buffering…"
                    : data === 2
                      ? "Paused"
                      : "Press P to play",
              data === 1,
            );
          },
        },
      });
    })
    .catch(() => {
      clearTimeout(timeout);
      status("YouTube offline · P to retry");
    });
  return () => {
    active = false;
    clearTimeout(timeout);
    player = undefined;
    instance?.destroy();
  };
}

export function attachLocal(video: HTMLVideoElement) {
  const notify = (status: string, playing = false) =>
    setCinema({ status, playing });
  notify("Local file · P to play");
  video.onplaying = () => notify("Playing", true);
  video.onpause = () => notify("Paused");
  video.onended = () => notify("Thanks for watching! Please use the exits.");
  video.onerror = () => notify("Unable to decode this file");
  player = {
    playVideo: () => {
      video.play().catch(() => notify("Playback blocked or unsupported file"));
    },
    pauseVideo: () => video.pause(),
    isMuted: () => video.muted,
    mute: () => {
      video.muted = true;
    },
    unMute: () => {
      video.muted = false;
    },
    setVolume: (v) => {
      video.volume = v / 100;
    },
    getCurrentTime: () => video.currentTime,
    seekTo: (s) => {
      video.currentTime = s;
    },
    getVideoData: () => ({}),
    destroy: () => video.pause(),
    loadVideoById: () => setCinema({ local: undefined }),
    setOption: () =>
      notify("Use embedded YouTube captions for CC", !video.paused),
  };
  return () => {
    video.onplaying = video.onpause = video.onended = video.onerror = null;
    player = undefined;
  };
}
