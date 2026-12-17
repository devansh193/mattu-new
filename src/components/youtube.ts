// Just the parts of YouTube's IFrame Player API that The Long Play uses.
// https://developers.google.com/youtube/iframe_api_reference

export type YouTubePlayer = {
  loadVideoById(video: { videoId: string; startSeconds: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  mute(): void;
  unMute(): void;
  getCurrentTime(): number | undefined;
  getDuration(): number | undefined;
  destroy(): void;
};
type Api = { Player: new (mount: HTMLElement, options: object) => YouTubePlayer };

declare global {
  interface Window {
    YT?: Api;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export const ENDED = 0;
export const PLAYING = 1;
export const PAUSED = 2;

/** The video id from any YouTube link: watch, youtu.be, shorts, live or embed. */
export const videoId = (link: string) => link.match(/(?:[?&]v=|youtu\.be\/|\/(?:shorts|live|embed)\/)([\w-]{11})(?![\w-])/)?.[1];

let api: Promise<Api> | undefined;

/** Fetches YouTube's player script once, on first use. */
export const loadYouTube = () =>
  (api ??= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      api = undefined; // let the next press of Play try again
      reject(new Error("YouTube's player script did not load"));
    };
    document.head.append(script);
  }));
