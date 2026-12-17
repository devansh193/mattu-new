"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { FilmCard, FLIGHT, Picture, ShortCard } from "./FilmCard";
import { trackNumber, type Film } from "./films";
import { FPS, Icon, PanelTab, timecode } from "./panel";
import { Section } from "./Section";
import { drawRings } from "./treeRings";
import { ENDED, loadYouTube, PAUSED, PLAYING, videoId, type YouTubePlayer } from "./youtube";

// Premiere's slate for a clip whose file can't be found.
const OFFLINE = [
  "Média hors ligne",
  "Offline-Medien",
  "Medios sin conexión",
  "Oggetto multimediale offline",
  "メディアオフライン",
  "미디어 오프라인",
  "媒体脱机",
  "Медиаданные недоступны",
];

const PREVIOUS = "M2 2v6M8 2L3.6 5 8 8z";
const NEXT = "M8 2v6M2 2l4.4 3L2 8z";
const SOUND = "M1.5 4v2h1.6L5.5 8V2L3.1 4zM7.2 3.6a2 2 0 0 1 0 2.8";
const MUTED = "M1.5 4v2h1.6L5.5 8V2L3.1 4zM7 4l2 2M9 4L7 6";
const EXPAND = "M1.5 3.8V1.5h2.3M6.2 1.5h2.3v2.3M8.5 6.2v2.3H6.2M3.8 8.5H1.5V6.2";

const Tool = ({ label, d, ...props }: { label: string; d: string } & React.ComponentProps<"button">) => (
  <button
    type="button"
    aria-label={label}
    className="grid size-8 cursor-pointer place-items-center text-[#b5b5b5] hover:text-white disabled:cursor-default disabled:text-[#555]"
    {...props}
  >
    <Icon d={d} className="size-3.5" />
  </button>
);

// The viewer darkens the page and brings in its panel around the growing picture, and clears out faster than it came.
const backdrop = { open: { opacity: 1, transition: { duration: 0.2 } }, closed: { opacity: 0, transition: { duration: 0.15 } } };
const chrome = { open: { opacity: 1, transition: { duration: 0.15, delay: 0.15 } }, closed: { opacity: 0, transition: { duration: 0.1 } } };

const neverChanges = () => () => {};
const prefersStillness = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

type Props = {
  id: string;
  title: string;
  films: readonly Film[];
  /** Vertical films: shown as one strip of tall frames, and opened in a tall monitor without the record. */
  tall?: boolean;
  /** The line beside the title. */
  children: React.ReactNode;
};

/** A titled wall of films. Picking one opens it in a Premiere-style program monitor. */
export const FilmSection = ({ id: anchor, title, films, tall = false, children }: Props) => {
  const wall = useRef<HTMLOListElement>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const player = useRef<YouTubePlayer>(null); // set once YouTube is ready for commands
  const booting = useRef(false);
  const wanted = useRef<{ videoId: string; startSeconds: number }>(undefined);
  const onEnded = useRef(() => {});
  const record = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState<number>(); // real length, once YouTube reports it
  const [loaded, setLoaded] = useState<string>(); // the video YouTube is showing
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [landed, setLanded] = useState(false); // the picture has reached the monitor, so the video can take over

  // iPhones can't put a page element in fullscreen. There, YouTube's own controls take over.
  const canFullscreen = useSyncExternalStore(
    neverChanges,
    () => document.fullscreenEnabled === true,
    () => true,
  );

  const film = films[index];
  const id = film.youtube && videoId(film.youtube);
  const live = !!id && loaded === id && !failed;
  const duration = length || film.seconds;

  // Draw the tree rings once and share the picture with the record and every placeholder through a CSS variable.
  useEffect(() => {
    if (tall) return;
    const canvas = document.createElement("canvas");
    let url = "";
    drawRings(canvas);
    canvas.toBlob((blob) => {
      if (!blob) return;
      url = URL.createObjectURL(blob);
      document.documentElement.style.setProperty("--rings", `url(${url})`);
    });
    return () => URL.revokeObjectURL(url);
  }, [tall]);

  useEffect(() => () => player.current?.destroy(), []);

  useEffect(() => {
    if (!playing || (id && !live)) return;
    let last = performance.now();
    const clock = setInterval(() => {
      const now = performance.now();
      const step = (now - last) / 1000;
      last = now;
      // Like Premiere, an offline clip still runs its timecode under the slate.
      setTime((t) => (live ? (player.current?.getCurrentTime() ?? t) : Math.min(film.seconds, t + step)));
    }, 1000 / FPS);
    return () => clearInterval(clock);
  }, [playing, film, id, live]);

  const fail = () => {
    setFailed(true);
    setLoaded(undefined);
    setPlaying(false);
  };

  const load = (video: { videoId: string; startSeconds: number }) => {
    player.current!.loadVideoById(video);
    setLoaded(video.videoId);
  };

  /** Creates the player on the first press of Play. Until then nothing but thumbnails comes from YouTube. */
  const boot = useEffectEvent((firstId: string) => {
    if (booting.current) return;
    booting.current = true;
    loadYouTube().then(
      ({ Player }) => {
        if (!screen.current) return;
        const mount = document.createElement("div");
        screen.current.append(mount);
        const created = new Player(mount, {
          host: "https://www.youtube-nocookie.com",
          width: "100%",
          height: "100%",
          videoId: firstId,
          playerVars: { controls: canFullscreen ? 0 : 1, playsinline: 1, rel: 0 },
          events: {
            onReady: () => {
              player.current = created;
              if (wanted.current) load(wanted.current);
            },
            onStateChange: ({ data }: { data: number }) => {
              if (!wanted.current) return; // an offline film is up, or the visitor paused before it loaded
              if (data === PLAYING) {
                setLength(created.getDuration());
                setPlaying(true);
              } else if (data === PAUSED) setPlaying(false);
              else if (data === ENDED) onEnded.current();
            },
            onAutoplayBlocked: () => setPlaying(false),
            onError: fail,
          },
        });
      },
      () => {
        booting.current = false;
        fail();
      },
    );
  });

  // Starting YouTube is heavy enough to drop frames, so the first time it waits for the picture to land.
  useEffect(() => {
    if (id && playing && landed) boot(id);
  }, [id, playing, landed]);

  const play = (next: Film, from: number) => {
    const nextId = next.youtube && videoId(next.youtube);
    setPlaying(true);
    setFailed(false);
    wanted.current = nextId ? { videoId: nextId, startSeconds: from } : undefined;
    if (!nextId) player.current?.pauseVideo();
    else if (loaded === nextId) player.current?.playVideo();
    else if (player.current) load(wanted.current!); // without a player yet, the effect above makes one
  };

  const pause = () => {
    setPlaying(false);
    if (live) player.current?.pauseVideo();
    else wanted.current = undefined;
  };
  const toggle = () => (playing ? pause() : play(film, time));

  /** The record slides out from behind the monitor. */
  const slideOut = (delay = 0) => {
    if (prefersStillness()) return;
    record.current?.animate([{ translate: "var(--tuck)" }, { translate: "0" }], {
      duration: 400,
      delay,
      fill: "backwards",
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    });
  };

  const select = (i: number) => {
    setIndex(i);
    setTime(0);
    setLength(undefined);
    play(films[i], 0);
    setLanded(true); // already in the viewer: the next picture is just there
    slideOut();
  };

  const pick = (i: number) => {
    if (i !== index) select(i);
    else if (!playing) play(film, time); // carries on where they left it
    viewer.current!.close(); // it may still be on its way out
    viewer.current!.showModal();
    setOpen(true);
    setLanded(false);
    slideOut(150);
  };

  const leave = () => {
    pause();
    setOpen(false);
    // Hand the page back right away. The viewer stays up, but no longer modal, until the picture is home.
    viewer.current!.close();
    viewer.current!.open = true;
  };

  // YouTube keeps the callbacks it was created with, so hand it the current one through a ref.
  useEffect(() => {
    onEnded.current = () => (index + 1 < films.length ? select(index + 1) : setPlaying(false));
  });

  return (
    <Section id={anchor} title={title} note={children}>
      {tall ? (
        // Edge to edge, so the frames sit in the page's own grid lines.
        <ol
          ref={wall}
          data-open={open || undefined}
          className={`-mx-4 mt-10 grid grid-cols-3 border-t border-line md:mt-12 ${films.length > 3 ? "md:grid-cols-6" : ""}`}
        >
          {films.map((item, i) => (
            <li
              key={item.title}
              // On its way home, the picture passes over its neighbours.
              className={`relative border-b border-l border-line max-md:nth-[3n+1]:border-l-transparent md:nth-[6n+1]:border-l-transparent ${i === index ? "z-1" : ""}`}
            >
              <ShortCard
                film={item}
                index={i}
                count={films.length}
                layoutId={`${anchor}-${i}`}
                picked={open && i === index}
                onPick={() => pick(i)}
              />
            </li>
          ))}
        </ol>
      ) : (
        <ol ref={wall} data-open={open || undefined} className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 md:mt-12 md:gap-x-8 md:gap-y-12">
          {films.map((item, i) => (
            <li key={item.title} className={`relative ${i === index ? "z-1" : ""}`}>
              <FilmCard
                film={item}
                index={i}
                layoutId={`${anchor}-${i}`}
                picked={open && i === index}
                progress={i === index ? time / duration : 0}
                onPick={() => pick(i)}
              />
            </li>
          ))}
        </ol>
      )}

      <motion.dialog
        ref={viewer}
        layoutRoot
        initial={false}
        animate={open ? "open" : "closed"}
        aria-label={film.title}
        onCancel={(e) => {
          e.preventDefault(); // Escape, but with the same exit as the close button
          leave();
        }}
        onClose={() => {
          if (viewer.current!.open) return; // only handed the page back, see above
          pause(); // the browser closed it by itself
          setOpen(false);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) leave();
        }}
        className={`fixed inset-0 z-50 m-0 h-dvh max-h-none w-screen max-w-none place-items-center overflow-clip bg-transparent p-4 text-white backdrop:bg-transparent open:grid ${
          open ? "" : "pointer-events-none"
        }`}
      >
        <motion.div variants={backdrop} className="pointer-events-none absolute inset-0 bg-black" />
        <motion.button
          variants={chrome}
          type="button"
          onClick={leave}
          aria-label="Close"
          className="absolute top-2 right-2 z-10 grid size-11 cursor-pointer place-items-center text-white/65 hover:text-white"
        >
          <Icon d="M2 2l6 6M8 2L2 8" className="size-4" />
        </motion.button>
        {/* The monitor is the sleeve here; the record sticks out, up on tall screens and right on wide ones.
            The width leaves room for the controls, whatever the screen's height. */}
        <div
          className={
            tall
              ? "relative w-[min(100%,calc((100dvh-9rem)*9/16))] min-w-44"
              : "relative w-[min(100%,calc((100dvh-9rem)*1.05))] pt-[36%] landscape:w-[min(100%,calc((100dvh-9rem)*2.5))] landscape:pt-0 landscape:pr-[29%]"
          }
        >
          {!tall && (
            <motion.div
              variants={chrome}
              aria-hidden
              className="absolute top-0 left-[13%] w-[74%] [--tuck:0_52%] landscape:inset-y-0 landscape:right-0 landscape:left-auto landscape:my-auto landscape:h-fit landscape:w-[47.5%] landscape:[--tuck:-58%_0]"
            >
              <div ref={record} className="relative aspect-square">
                {/* A shadow rather than a gradient box, so the glow never widens the page. */}
                <div className="absolute inset-[8%] rounded-full shadow-[0_0_5rem_1.5rem_rgb(240_135_90/0.22)]" />
                {/* Clipped because the picture is square: its corners would swing past the page edge as it turns. */}
                <div className="absolute inset-0 overflow-clip">
                  <div className="lp-spin absolute inset-0" style={{ animationPlayState: playing ? "running" : "paused" }}>
                    <div className="absolute inset-0 bg-(image:--rings) bg-cover" />
                    <div className="absolute inset-[35%] grid place-items-center rounded-full bg-ember text-black shadow-[0_0_0_3px_#1a0a04]">
                      <span className="absolute top-[14%] font-pixel text-[clamp(1rem,2.4vw,1.5rem)] leading-none">
                        {trackNumber(index)}
                      </span>
                      <span className="size-[9%] rounded-full bg-black" />
                      <span className="absolute bottom-[16%] text-[8px] leading-none font-medium">The Long Play</span>
                    </div>
                  </div>
                </div>
                {/* Light on the grooves stays put while the record turns. */}
                <div className="absolute inset-[4%] rounded-full bg-[conic-gradient(from_20deg,transparent_0_8%,rgb(255_225_200/0.16)_13%,transparent_19%_55%,rgb(255_225_200/0.12)_62%,transparent_69%)]" />
              </div>
            </motion.div>
          )}

          <div ref={panel} className="relative text-[#a8a8a8] select-none [&:fullscreen]:flex [&:fullscreen]:flex-col">
            <motion.div variants={chrome} className="absolute inset-0 bg-[#1d1d1d] shadow-[0_0_40px_10px_rgb(0_0_0/0.75)]" />
            <motion.div variants={chrome} className="relative">
              <PanelTab>Program: {film.title}</PanelTab>
            </motion.div>
            <div
              className={`relative z-10 in-[:fullscreen]:aspect-auto in-[:fullscreen]:max-h-none in-[:fullscreen]:flex-1 ${
                tall ? "mx-auto aspect-[9/16] max-h-[calc(100dvh-9rem)]" : "aspect-video"
              }`}
            >
              {/* A new key per film: stepping to the next one swaps the picture on the spot, and only opening and closing fly. */}
              <AnimatePresence key={index} onExitComplete={() => viewer.current?.close()}>
                {open && (
                  <motion.div
                    layoutId={`${anchor}-${index}`}
                    layoutDependency="viewer"
                    transition={landed ? { duration: 0 } : FLIGHT}
                    onLayoutAnimationComplete={() => setLanded(true)}
                    transformTemplate={(_, transform) => {
                      if (screen.current) screen.current.style.transform = transform; // the video goes wherever the picture goes
                      return transform;
                    }}
                    className="absolute inset-0 overflow-clip bg-black"
                  >
                    <Picture film={film} index={index} strip={tall ? films.length : undefined} />
                    {(!id || failed) && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1, transition: { duration: 0.15, delay: 0.15 } }}
                        exit={{ opacity: 0, transition: { duration: 0.1 } }}
                        className="absolute inset-0 flex flex-col items-center justify-center gap-[3%] bg-[#a3201c] text-center text-white"
                      >
                        <p className="text-[clamp(1.25rem,3.4vw,2.25rem)] leading-none font-medium">Media offline</p>
                        <p className="max-w-[80%] text-[clamp(0.625rem,1.2vw,0.8125rem)] leading-relaxed text-white/80">
                          {OFFLINE.join("  ·  ")}
                        </p>
                      </motion.div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
              {/* YouTube puts its iframe in here, and React leaves it alone. It fades in over the picture, and back into it on the way out. */}
              <div
                ref={screen}
                className={`absolute inset-0 transition-opacity duration-100 ${live && landed ? "" : "invisible"} ${
                  open && live && landed ? "" : "opacity-0"
                }`}
              />
              {/* Click the picture to play; once YouTube is showing, it takes the clicks itself. Keyboard users have the same button below. */}
              {!live && (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-hidden
                  onClick={toggle}
                  className="absolute inset-0 grid cursor-pointer place-items-center"
                >
                  {id && !failed && !playing && (
                    <span className="grid size-16 place-items-center bg-black/75 text-white">
                      <svg viewBox="0 0 10 10" className="size-5 fill-current">
                        <path d="M1.5 0l8 5-8 5z" />
                      </svg>
                    </span>
                  )}
                </button>
              )}
              {failed && (
                <a
                  href={film.youtube}
                  target="_blank"
                  rel="noreferrer"
                  className="absolute inset-x-0 top-[70%] mx-auto w-fit text-sm text-white underline underline-offset-4"
                >
                  Watch on YouTube
                </a>
              )}
            </div>

            <motion.div variants={chrome} className="relative">
              <div className="flex items-center justify-between px-3 pt-2 text-[13px] leading-none tabular-nums">
                <span className="text-[#4b9cf5]">{timecode(Math.floor(time * FPS))}</span>
                <span className="text-[#8f8f8f]">{timecode(Math.floor(duration * FPS))}</span>
              </div>
              <div className="relative mx-3 mt-1.5 h-4 has-focus-visible:outline-1 has-focus-visible:outline-[#4b9cf5]">
                <div className="absolute inset-x-0 bottom-0 h-1.5 border-b border-[#4a4a4a] bg-[repeating-linear-gradient(90deg,#5a5a5a_0_1px,transparent_1px_2.5%)]" />
                <div className="pointer-events-none absolute inset-y-0 w-px bg-[#4b9cf5]" style={{ left: `${(time / duration) * 100}%` }}>
                  <span className="absolute top-0 -left-1.25 size-2.75 bg-[#4b9cf5] [clip-path:polygon(0_0,100%_0,100%_50%,50%_100%,0_50%)]" />
                </div>
                <input
                  type="range"
                  min={0}
                  max={duration}
                  step={1 / FPS}
                  value={time}
                  onChange={(e) => {
                    setTime(e.target.valueAsNumber);
                    if (live) player.current?.seekTo(e.target.valueAsNumber, true);
                  }}
                  aria-label="Seek"
                  aria-valuetext={`${timecode(Math.floor(time * FPS))} of ${timecode(Math.floor(duration * FPS))}`}
                  className="scrubber absolute inset-y-0 -left-2 h-full w-[calc(100%+1rem)]"
                />
              </div>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center px-1 py-0.5">
                <span />
                <span className="flex">
                  <Tool label="Previous" d={PREVIOUS} disabled={index === 0} onClick={() => select(index - 1)} />
                  <button
                    type="button"
                    onClick={toggle}
                    aria-label={playing ? "Pause" : `Play ${film.title}`}
                    className="grid size-8 cursor-pointer place-items-center text-white hover:text-[#4b9cf5]"
                  >
                    <svg viewBox="0 0 10 10" className="size-3 fill-current" aria-hidden>
                      <path d={playing ? "M1 0h3v10H1zM6 0h3v10H6z" : "M1 0l9 5-9 5z"} />
                    </svg>
                  </button>
                  <Tool label="Next" d={NEXT} disabled={index === films.length - 1} onClick={() => select(index + 1)} />
                </span>
                <span className="flex justify-end">
                  <Tool
                    label={muted ? "Unmute" : "Mute"}
                    d={muted ? MUTED : SOUND}
                    disabled={!live}
                    onClick={() => {
                      if (muted) player.current?.unMute();
                      else player.current?.mute();
                      setMuted(!muted);
                    }}
                  />
                  {canFullscreen && (
                    <Tool
                      label="Fullscreen"
                      d={EXPAND}
                      disabled={!id || failed}
                      onClick={() => (document.fullscreenElement ? document.exitFullscreen() : panel.current?.requestFullscreen())}
                    />
                  )}
                </span>
              </div>
            </motion.div>
          </div>
        </div>
      </motion.dialog>
    </Section>
  );
};
