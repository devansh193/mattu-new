"use client";

import { useEffect, useRef, useState } from "react";
import { EditTracks, ToolIcons, type Stage } from "./EditTracks";
import { FPS, Key, timecode } from "./panel";
import { mountTree, PHASES } from "./storyTree";

const SECONDS = 10; // long enough to read each subtitle
const TOTAL = FPS * SECONDS;

/** What happens to a client's footage. Each stage is one clip and one subtitle. */
const STAGES: Stage[] = [
  { name: "Footage", span: PHASES.roots, line: "You bring me hours of raw footage." },
  { name: "Cut", span: PHASES.trunk, line: "I cut it down to what matters." },
  { name: "Feeling", span: PHASES.branches, line: "Animation and Sound make people feel it." },
  { name: "Story", span: [PHASES.branches[1], 1], line: "The video ends. Your story lives on." },
];

export const Hero = () => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const playhead = useRef(0);
  const delay = useRef(300); // ms before the autoplay; pressing Play skips it
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => mountTree(canvas.current!, () => playhead.current), []);

  useEffect(() => {
    playhead.current = frame / TOTAL;
  }, [frame]);

  useEffect(() => {
    if (!playing) return;
    const from = playhead.current * TOTAL;
    let start = 0;
    let raf = requestAnimationFrame(function tick(now) {
      start ||= now + delay.current;
      const next = Math.min(TOTAL, Math.floor(from + (Math.max(0, now - start) / 1000) * FPS));
      setFrame(next);
      if (next === TOTAL) setPlaying(false);
      else raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const stage = STAGES.find(({ span }) => frame / TOTAL < span[1]) ?? STAGES[STAGES.length - 1];

  const toggle = () => {
    delay.current = 0;
    if (!playing && frame === TOTAL) {
      playhead.current = 0;
      setFrame(0);
    }
    setPlaying(!playing);
  };

  return (
    // Fills the first screen: viewport minus the navbar and the layout padding.
    <section aria-label="Intro" className="flex min-h-[calc(100svh-5.5rem)] flex-col">
      <div className="flex flex-col items-center px-4 pt-[clamp(0.75rem,1.5svh,5rem)] pb-[clamp(1.5rem,4svh,5rem)] text-center">
        <h1 className="font-pixel text-[clamp(1.25rem,min(6.2vw,6.2svh),3.25rem)] leading-[1.12] text-balance">
          Turning footage into stories <br className="max-md:hidden" />
          that live forever
        </h1>
      </div>

      <div className="relative min-h-70 flex-1">


          <canvas
            ref={canvas}
            role="img"
            aria-label="A glowing tree that grows from a seed as the timeline plays"
            className="pointer-events-none absolute inset-0 size-full md:-top-8 md:h-[calc(100%+2rem)]"
          />
          <p className="pointer-events-none absolute inset-x-0 bottom-5 px-4 md:bottom-3 text-center text-base text-balance md:text-xl">
            <span className="box-decoration-clone bg-black/75 px-2.5 py-1">{stage.line}</span>
          </p>
      </div>

      <div className="relative border-t border-line select-none">
        <Key className="top-[-3.5px] left-[-3.5px]" />
        <Key className="top-[-3.5px] right-[-3.5px]" />
        <EditTracks
          stages={STAGES}
          active={stage}
          seconds={SECONDS}
          controls={
            <>
              <span className="text-[13px] leading-4 text-[#4b9cf5] tabular-nums">{timecode(frame)}</span>
              <span className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggle}
                  aria-label={playing ? "Pause" : "Play"}
                  className="-mx-1.5 -my-1 grid size-6 cursor-pointer place-items-center text-white hover:text-[#4b9cf5]"
                >
                  <svg viewBox="0 0 10 10" className="size-2.5 fill-current" aria-hidden>
                    <path d={playing ? "M1 0h3v10H1zM6 0h3v10H6z" : "M1 0l9 5-9 5z"} />
                  </svg>
                </button>
                <ToolIcons />
              </span>
            </>
          }
        >
            {/* Clips stay dim until the story reaches them. */}
            <div
              aria-hidden
              className="pointer-events-none absolute top-6 right-0 bottom-0 bg-black/50 md:top-8"
              style={{ left: `${(frame / TOTAL) * 100}%` }}
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-y-0 z-20 w-px bg-[#4b9cf5] shadow-[0_0_0_0.5px_rgb(0_0_0/0.7)]"
              style={{ left: `${(frame / TOTAL) * 100}%` }}
            >
              <span className="absolute top-2.5 -left-[5px] h-[11px] w-[11px] bg-[#4b9cf5] md:top-[18px] [clip-path:polygon(0_0,100%_0,100%_50%,50%_100%,0_50%)]" />
            </div>
            {/* Native range on top: drag, touch and arrow keys for free. Widened by half a thumb per side so it tracks the playhead. */}
            <input
              type="range"
              min={0}
              max={TOTAL}
              value={frame}
              onChange={(e) => {
                setPlaying(false);
                setFrame(e.target.valueAsNumber);
              }}
              aria-label="Scrub the timeline to grow the tree"
              aria-valuetext={`${timecode(frame)}, ${stage.name}: ${stage.line}`}
              className="scrubber absolute inset-y-0 -left-2 z-20 h-full w-[calc(100%+1rem)]"
            />
        </EditTracks>
      </div>
    </section>
  );
};
