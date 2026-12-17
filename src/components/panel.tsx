import type { ReactNode } from "react";

// Pieces shared by the Premiere-style panels.

export const FPS = 24;

/** 00:00:00:00, from a whole number of frames. */
export const timecode = (frame: number) =>
  [frame / FPS / 3600, (frame / FPS / 60) % 60, (frame / FPS) % 60, frame % FPS]
    .map((n) => String(Math.floor(n)).padStart(2, "0"))
    .join(":");

/** Keyframe marker for grid crossings. Position it with left/right/top/bottom classes. */
export const Key = ({ className }: { className: string }) => (
  <span aria-hidden className={`absolute z-10 size-1.5 rotate-45 bg-ember ${className}`} />
);

export const Icon = ({ d, className = "" }: { d: string; className?: string }) => (
  <svg viewBox="0 0 10 10" aria-hidden className={`size-2.5 shrink-0 fill-none stroke-current ${className}`}>
    <path d={d} strokeWidth="0.9" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** The tab strip along the top of a panel. */
export const PanelTab = ({ children }: { children: ReactNode }) => (
  <div aria-hidden className="flex h-[22px] items-stretch bg-[#161616] text-[11px]">
    <span className="flex min-w-0 items-center gap-2 border-b border-[#4b9cf5] bg-[#1d1d1d] px-2.5 whitespace-nowrap text-[#e2e2e2]">
      <span className="text-[#8f8f8f]">×</span>
      <span className="truncate">{children}</span>
      <Icon d="M1.5 3h7M1.5 5h7M1.5 7h7" className="text-[#8f8f8f]" />
    </span>
  </div>
);
