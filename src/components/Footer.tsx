"use client";

import { useEffect, useRef } from "react";

const WORD = "WORKWITHKURO";
// The pixel font draws the word on a grid this size, so the canvas has exactly one pixel for each of its squares.
const COLUMNS = 205;
const ROWS = 19;
const REACH = 20; // how far heat spreads, in squares
const COOLING = 1800; // ms from white hot to cold

// Cold to hot, like a thermal camera.
const HEAT = [
  [51, 51, 51],
  [38, 66, 160],
  [122, 53, 201],
  [217, 58, 134],
  [240, 135, 90],
  [247, 185, 62],
  [255, 246, 220],
];

/** The end of the page: the word heats up under the pointer, or as the page scrolls to it, and cools through every colour. */
export const Footer = () => {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const word = canvas.current!;
    const area = word.parentElement!;
    const context = word.getContext("2d", { willReadFrequently: true })!;
    const heat = new Float32Array(COLUMNS * ROWS);
    let picture: ImageData | undefined; // once the font is in
    let frame = 0;
    let before = 0;

    const draw = (now: number) => {
      frame = 0;
      if (!picture) return;
      const cooled = Math.min(50, now - before) / COOLING;
      before = now;
      heat.forEach((hot, i) => {
        heat[i] = Math.max(0, hot - cooled);
        const at = heat[i] * (HEAT.length - 1);
        const from = Math.min(HEAT.length - 2, Math.floor(at));
        for (let c = 0; c < 3; c++) picture!.data[i * 4 + c] = HEAT[from][c] + (HEAT[from + 1][c] - HEAT[from][c]) * (at - from);
      });
      context.putImageData(picture, 0, 0);
      if (heat.some((hot) => hot > 0)) frame = requestAnimationFrame(draw);
    };

    /** Heats everything near the line between two points, so a fast pointer leaves no gaps. */
    const warm = ([x0, y0]: number[], [x1, y1]: number[]) => {
      const [dx, dy] = [x1 - x0, y1 - y0];
      for (let i = 0; i < heat.length; i++) {
        const [x, y] = [(i % COLUMNS) + 0.5 - x0, Math.floor(i / COLUMNS) + 0.5 - y0];
        const along = Math.min(1, Math.max(0, (x * dx + y * dy) / (dx * dx + dy * dy || 1)));
        heat[i] = Math.max(heat[i], 1 - (Math.hypot(x - along * dx, y - along * dy) / REACH) ** 2);
      }
      if (frame) return;
      before = performance.now();
      frame = requestAnimationFrame(draw);
    };

    let pointer: number[] | undefined;
    const move = (e: PointerEvent) => {
      const box = word.getBoundingClientRect();
      const to = [((e.clientX - box.left) / box.width) * COLUMNS, ((e.clientY - box.top) / box.height) * ROWS];
      warm(pointer ?? to, to);
      pointer = to;
    };
    const leave = () => (pointer = undefined);

    // Runs left to right while the footer comes into view, and reaches the last letter at the bottom of the page.
    let sweep = 0;
    const follow = () => {
      const { top, height } = area.getBoundingClientRect();
      const to = Math.min(1, Math.max(0, (window.innerHeight - top) / height)) * COLUMNS;
      if (to !== sweep) warm([sweep, ROWS / 2], [to, ROWS / 2]);
      sweep = to;
    };

    const font = `${1000 / 38}px ${getComputedStyle(word).fontFamily}`; // a square is 38/1000 of the font size
    let gone = false;
    document.fonts.load(font, WORD).then(() => {
      if (gone) return;
      context.font = font;
      context.fillText(WORD, -2, ROWS); // two empty squares come before the first letter
      picture = context.getImageData(0, 0, COLUMNS, ROWS);
      for (let i = 3; i < picture.data.length; i += 4) picture.data[i] = picture.data[i] > 127 ? 255 : 0;
      draw(performance.now());
    });

    area.addEventListener("pointermove", move);
    area.addEventListener("pointerleave", leave);
    window.addEventListener("scroll", follow, { passive: true });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      area.removeEventListener("pointermove", move);
      area.removeEventListener("pointerleave", leave);
      window.removeEventListener("scroll", follow);
    };
  }, []);

  return (
    <footer className="border-t border-line">
      <div className="mx-auto max-w-5xl touch-pan-y border-x border-line px-4 pb-8 select-none md:pb-12">
        <p className="flex h-14 items-center text-sm text-white/50 md:mb-4">© 2025 Kuro</p>
        <canvas
          ref={canvas}
          width={COLUMNS}
          height={ROWS}
          role="img"
          aria-label={WORD}
          className="w-full font-pixel [image-rendering:pixelated]"
        />
      </div>
    </footer>
  );
};
