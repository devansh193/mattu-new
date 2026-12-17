"use client";

import { useEffect, useState, type PointerEvent } from "react";
import { Chapters, EDITS, LOCK, Row, Ruler, SOUND, type Chapter, type Track } from "./EditTracks";
import { FPS, Icon, timecode } from "./panel";

const PIXELS_PER_SECOND = 100;

/** Cuts for each chapter, squeezed into its stretch of the page. */
const cut = (chapters: Chapter[]) =>
  chapters.flatMap(({ span: [from, to] }, i) =>
    EDITS[i % EDITS.length].map((clip) => ({ ...clip, at: from + clip.at * (to - from), len: clip.len * (to - from) })),
  );

// Lane widths, from the page border outwards. With the panel's own border they add up to its 50px.
const RULER = 16;
const CHAPTERS = 13;
const PICTURE = 11;
const AUDIO = 9;

const Badge = ({ id, on, width }: { id: string; on?: boolean; width: number }) => (
  <span className="flex flex-col items-center gap-1" style={{ width }}>
    <Icon d={LOCK} className="size-2!" />
    <span
      className={`rounded-[1px] px-0.5 text-[8px] [writing-mode:vertical-rl] ${on ? "bg-[#2f6fc2] text-white" : "bg-[#3a3a3a]"}`}
      style={{ lineHeight: `${width - 2}px` }}
    >
      {id}
    </span>
  </span>
);

/**
 * The page's scrollbar, drawn as the hero's timeline turned on its side: each section is a clip and the
 * playhead is the scroll position. It sits against the left border of the page, and needs 50px of room there.
 * Hidden from screen readers because it only repeats what scrolling already does.
 */
export const ScrollTimeline = () => {
  const [top, setTop] = useState(0);
  const [travel, setTravel] = useState(1); // how far the page can scroll, in px
  const [chapters, setChapters] = useState<Chapter[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    const follow = () => setTop(window.scrollY);
    const measure = () => {
      // After a link is followed, Next keeps the previous page in the document, hidden.
      const sections = [...document.querySelectorAll<HTMLElement>("section")].filter((section) => section.checkVisibility());
      const starts = sections.map((section, i) => (i ? (section.getBoundingClientRect().top + window.scrollY) / root.scrollHeight : 0));
      // Clips are named after the section's label, or else its heading.
      setChapters(
        sections.map((section, i) => ({
          name: section.ariaLabel ?? section.querySelector("h1, h2")?.textContent ?? "",
          span: [starts[i], starts[i + 1] ?? 1],
        })),
      );
      setTravel(Math.max(1, root.scrollHeight - root.clientHeight));
      follow();
    };
    const watcher = new ResizeObserver(measure); // also reports once straight away
    watcher.observe(document.body);
    window.addEventListener("scroll", follow, { passive: true });
    return () => {
      watcher.disconnect();
      window.removeEventListener("scroll", follow);
    };
  }, []);

  const progress = Math.min(1, Math.max(0, top / travel));
  const active = chapters.findLast(({ span }) => span[0] <= progress);
  const seconds = travel / PIXELS_PER_SECOND;
  const step = [1, 2, 5, 10, 20, 30, 60].find((s) => seconds / s <= 9) ?? 120;

  const picture = cut(chapters);
  const tracks: Track[] = [
    { id: "V1", height: PICTURE, clips: picture },
    {
      id: "A1",
      height: AUDIO,
      clips: picture.filter((_, i) => i % 5 !== 3).map(({ at, len }) => ({ at, len, color: SOUND })),
      wave: 0,
    },
  ];

  const seek = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    window.scrollTo({ top: ((e.clientY - box.top) / box.height) * travel, behavior: "instant" });
  };

  return (
    <div
      aria-hidden
      data-scroll-timeline
      className="fixed inset-y-0 right-[calc(50%+32rem)] hidden w-[50px] overflow-clip border-l border-[#161616] bg-[#1d1d1d] text-[9px] text-[#a8a8a8] select-none min-[71rem]:block"
    >
      {/* As tall as the navbar, so its lower edge continues the navbar's line. */}
      <div className="absolute inset-x-0 top-0 h-14 border-b border-line bg-[#2a2a2a]">
        <span className="block pt-2 text-center text-[10px] leading-none text-[#4b9cf5] tabular-nums">
          {timecode(Math.floor((top / PIXELS_PER_SECOND) * FPS)).slice(3)}
        </span>
        <div className="absolute bottom-1 flex flex-row-reverse text-[#9c9c9c]" style={{ right: RULER }}>
          <Badge id="C1" width={CHAPTERS} />
          <Badge id="V1" on width={PICTURE} />
          <Badge id="A1" on width={AUDIO} />
        </div>
      </div>

      {/* Laid out like any horizontal timeline, then turned a quarter clockwise around the panel's right edge. */}
      <div className="absolute top-14 left-full w-[calc(100dvh-3.5rem)] origin-top-left rotate-90 pr-3">
        <div
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            seek(e);
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e);
          }}
          className="relative cursor-ns-resize touch-none"
        >
          <Ruler seconds={seconds} step={step} className="h-4 text-[8px] [--tick:13px]" />
          <div className="relative z-10">
            <Chapters chapters={chapters} active={active} height={CHAPTERS} />
          </div>
          {/* The lanes are too thin for the sound clips' fx badges. */}
          <div className="[&>:last-child_i]:hidden">
            {tracks.map((track) => (
              <Row key={track.id} track={track} />
            ))}
          </div>
          {/* Clips stay dim until the page reaches them. */}
          <div className="absolute top-4 right-0 bottom-0 bg-black/50" style={{ left: `${progress * 100}%` }} />
          <div
            className="absolute inset-y-0 z-20 w-px bg-[#4b9cf5] shadow-[0_0_0_0.5px_rgb(0_0_0/0.7)]"
            style={{ left: `${progress * 100}%` }}
          >
            <span className="absolute top-0.5 -left-[6px] size-[13px] bg-[#4b9cf5] [clip-path:polygon(0_0,100%_0,100%_50%,50%_100%,0_50%)]" />
          </div>
        </div>
      </div>
    </div>
  );
};
