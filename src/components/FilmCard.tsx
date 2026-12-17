"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { trackNumber, type Film } from "./films";
import { FPS, timecode } from "./panel";
import { videoId } from "./youtube";

const thumbnail = (id: string, name: string) => `https://i.ytimg.com/vi/${id}/${name}.jpg`;

/** A film's YouTube thumbnail, filling its parent. Shorts have an upright one too. */
export const Thumbnail = ({ id, tall }: { id: string; tall: boolean }) => {
  // Films uploaded below 720p have no large thumbnail; YouTube sends a 120px grey one instead.
  const check = (img: HTMLImageElement | null) => {
    if (img?.naturalWidth && img.naturalWidth <= 120) img.src = thumbnail(id, "hqdefault");
  };
  return (
    // eslint-disable-next-line @next/next/no-img-element -- already sized and served by YouTube's CDN
    <img
      ref={check} // it may have loaded before React did
      onLoad={(e) => check(e.currentTarget)}
      src={thumbnail(id, tall ? "oardefault" : "maxresdefault")}
      alt=""
      loading="lazy"
      className="absolute inset-0 size-full object-cover"
    />
  );
};

/** How a picture travels between its card and the viewer: 300ms, no bounce. The viewer's own fades are timed to finish with it. */
export const FLIGHT = { type: "spring", duration: 0.3, bounce: 0 } as const;

/**
 * What a card shows, and what grows into the viewer: the film's thumbnail or, until it has a video, a piece of the trunk.
 * On the wall the cards are windows onto one big slice; in a `strip` of so many frames, they share one from bark to bark.
 */
export const Picture = ({ film, index, strip }: { film: Film; index: number; strip?: number }) => {
  const id = film.youtube && videoId(film.youtube);
  if (id) return <Thumbnail id={id} tall={strip !== undefined} />;
  return (
    <span
      className="absolute inset-0 bg-(image:--rings)"
      style={
        strip
          ? { backgroundSize: `${strip * 100}%`, backgroundPosition: `${(index / (strip - 1)) * 100}% 50%` }
          : { backgroundSize: "420%", backgroundPosition: `${16 + (index % 3) * 34}% ${index < 3 ? 37 : 63}%` }
      }
    />
  );
};

type CardProps = {
  film: Film;
  index: number;
  /** Shared with the picture in the viewer, so that Motion moves one into the other. */
  layoutId: string;
  /** Open in the viewer. The rest of the wall stays dimmed meanwhile, as it was under the mouse. */
  picked: boolean;
  onPick: () => void;
};

const DIM = "pointer-fine:in-[ol:has(button:hover)]:not-hover:opacity-45 in-data-open:not-data-picked:opacity-45";

const PlayMark = () => (
  <svg viewBox="0 0 10 10" className="size-2 fill-current" aria-hidden>
    <path d="M1 0l9 5-9 5z" />
  </svg>
);

/** 06:12, or 01:15:00 for the really long ones. */
const runtime = (seconds: number) =>
  timecode(seconds * FPS)
    .slice(0, 8)
    .replace(/^00:/, "");

/** One film on the wall: its thumbnail, and whose it is. */
export const FilmCard = ({ film, index, layoutId, picked, progress, onPick }: CardProps & { progress: number }) => {
  const id = film.youtube && videoId(film.youtube);
  const [frame, setFrame] = useState<number>(); // which preview frame the mouse is over
  return (
    <button
      type="button"
      onClick={onPick}
      data-picked={picked || undefined}
      // Hovering one card dims the rest. The ::before reaches halfway across the gaps in the wall, so that
      // moving to the next card never passes through a spot where nothing is hovered and all of them flash.
      className={`group block w-full cursor-pointer text-left outline-none before:absolute before:-inset-x-2 before:-inset-y-4 md:before:-inset-x-4 md:before:-inset-y-5 ${DIM}`}
    >
      <motion.span
        data-thumb
        layoutId={layoutId}
        layoutDependency="card" // only ever moves to and from the viewer, not when the page reflows
        transition={FLIGHT}
        // Like Premiere's thumbnails: move across one to skim the film.
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse") return;
          const box = e.currentTarget.getBoundingClientRect();
          setFrame(Math.min(2, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * 3))));
        }}
        onPointerLeave={() => setFrame(undefined)}
        className="relative block aspect-video overflow-clip bg-black outline-offset-3 outline-[#4b9cf5] group-focus-visible:outline-2"
      >
        <Picture film={film} index={index} />
        {id ? (
          // YouTube keeps a frame from a quarter, half and three quarters of the way through.
          frame !== undefined &&
          [0, 1, 2].map((n) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={n}
              src={thumbnail(id, `hq${n + 1}`)}
              alt=""
              className={`absolute inset-0 size-full object-cover ${frame === n ? "" : "invisible"}`}
            />
          ))
        ) : (
          <span className="absolute top-2 left-2 bg-[#a3201c] px-1.5 py-1 text-[11px] leading-none text-white">Media offline</span>
        )}
        <span className="absolute inset-0 inset-ring inset-ring-white/10" />
        <span className="absolute bottom-2 left-2 flex items-center gap-1.5 bg-black/80 px-2 py-1.5 text-[12px] leading-none text-white tabular-nums group-hover:bg-ember group-hover:text-black group-focus-visible:bg-ember group-focus-visible:text-black group-data-picked:bg-ember group-data-picked:text-black">
          <PlayMark />
          {runtime(film.seconds)}
        </span>
        {progress > 0 && <span className="absolute bottom-0 left-0 h-0.5 bg-ember" style={{ width: `${progress * 100}%` }} />}
      </motion.span>

      <span className="mt-3 grid grid-cols-[1.75rem_1fr] items-baseline text-[15px] leading-snug max-md:text-sm">
        <span className="font-pixel text-white/45 group-hover:text-ember group-focus-visible:text-ember group-data-picked:text-ember">
          {trackNumber(index)}
        </span>
        <span>
          {film.title}
          <span className="block text-[13px] text-white/50">{film.detail}</span>
        </span>
      </span>
    </button>
  );
};

/** One vertical film in the strip of `count`: nothing but the frame, its title and its length. */
export const ShortCard = ({ film, index, count, layoutId, picked, onPick }: CardProps & { count: number }) => (
  <button
    type="button"
    onClick={onPick}
    data-picked={picked || undefined}
    className={`group block w-full cursor-pointer text-left -outline-offset-2 outline-[#4b9cf5] focus-visible:outline-2 ${DIM}`}
  >
    <motion.span
      data-thumb
      layoutId={layoutId}
      layoutDependency="card"
      transition={FLIGHT}
      className="relative block aspect-[9/16] overflow-clip bg-black"
    >
      <Picture film={film} index={index} strip={count} />
      <span className="absolute inset-0 inset-ring inset-ring-white/15" />
    </motion.span>
    <span className="block px-4 pt-3 pb-4 text-[15px] leading-snug max-md:px-3 max-md:text-sm">
      {film.title}
      <span className="mt-1 flex items-center gap-1.5 text-[13px] text-white/50 tabular-nums group-hover:text-ember group-focus-visible:text-ember group-data-picked:text-ember">
        <PlayMark />
        {runtime(film.seconds)}
      </span>
    </span>
  </button>
);
