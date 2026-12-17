import { useId, type ReactNode } from "react";
import { FPS, Icon, PanelTab, timecode } from "./panel";
import { mulberry32, PHASES } from "./storyTree";

// Decorative sequence, styled after Premiere Pro's timeline panel. The picture track tells
// the story on its own: long raw takes, then frantic cutting, then rhythm, then held shots.

/** A stretch of a sequence, 0 to 1, shown as a clip on the caption track. */
export type Chapter = { name: string; span: readonly [number, number] };
export type Stage = Chapter & { line: string };
type Clip = { at: number; len: number; color: string; name?: string };

// Premiere's default label colours.
const IRIS = "#729acc";
const VIOLET = "#a690e0";
const CARIBBEAN = "#2bc48b";
const LAVENDER = "#d183d8";
const CERULEAN = "#2fb4d2";
const ROSE = "#ee6fa0";
const MANGO = "#eda63b";

const rand = mulberry32(23);
const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
const digits = (n: number, width: number) => String(n).padStart(width, "0");

/** Fills from..to with clips of min..max length; `gap` is the chance a slot is left empty. */
function lay(from: number, to: number, min: number, max: number, gap: number, colors: string[], name?: () => string) {
  const clips: Clip[] = [];
  for (let at = from; at < to - 0.001;) {
    const len = Math.min(min + rand() * (max - min), to - at);
    if (rand() >= gap) clips.push({ at, len, color: pick(colors), name: name?.() });
    at += len;
  }
  return clips;
}

const camera = () => `A00${1 + Math.floor(rand() * 4)}_C${digits(Math.floor(rand() * 90), 3)}.mp4`;
const { roots, trunk, branches } = PHASES;

const picture = [
  ...lay(roots[0], roots[1], 0.036, 0.07, 0, [IRIS], camera),
  ...lay(trunk[0], trunk[1], 0.0025, 0.011, 0.14, [IRIS, IRIS, VIOLET, CERULEAN, MANGO, ROSE], camera),
  ...lay(branches[0], branches[1], 0.008, 0.026, 0.04, [VIOLET, VIOLET, IRIS, CERULEAN], camera),
  ...lay(branches[1], 1, 0.03, 0.06, 0, [VIOLET, IRIS, MANGO], camera),
];

// Dialogue stays linked to picture, so it shares every cut. Some shots run silent.
const dialogue = picture.filter(({ at }) => at < roots[1] || rand() < 0.74).map((shot) => ({ ...shot, color: CARIBBEAN }));

// Dissolves sit on cuts between neighbouring shots once the edit finds its rhythm.
const dissolves = picture
  .slice(1)
  .filter(({ at }) => at > branches[0] && rand() < 0.4)
  .map(({ at }) => at);

const music = [
  { at: 0.2, len: 0.215, color: CARIBBEAN, name: "MX_Tension.wav" },
  { at: 0.415, len: 0.285, color: CARIBBEAN, name: "MX_Theme.wav" },
  { at: 0.7, len: 0.3, color: CARIBBEAN, name: "MX_Finale.wav" },
];

export type Track = {
  id: string;
  height: number;
  clips: Clip[];
  on?: boolean; // targeted and source-patched, like V1/A1 in a fresh sequence
  fades?: number[];
  wave?: number; // offset into WAVE so no two tracks match
};

const CAPTIONS: Track = { id: "C1", height: 18, clips: [] };
const VIDEO: Track[] = [
  CAPTIONS,
  {
    id: "V3",
    height: 12,
    clips: [
      { at: 0.46, len: 0.24, color: LAVENDER, name: "Adjustment Layer" },
      { at: 0.7, len: 0.3, color: LAVENDER, name: "Adjustment Layer – Grade" },
    ],
  },
  { id: "V2", height: 13, clips: lay(trunk[1] - 0.05, 1, 0.012, 0.045, 0.5, [ROSE], () => "Graphic") },
  { id: "V1", height: 25, clips: picture, on: true, fades: dissolves },
];
const AUDIO: Track[] = [
  { id: "A1", height: 22, clips: dialogue, on: true, wave: 0 },
  { id: "A2", height: 14, clips: lay(trunk[0], 1, 0.003, 0.016, 0.7, [CARIBBEAN]), wave: 60 },
  { id: "A3", height: 20, clips: music, wave: 30, fades: [0.2, 0.415, 0.7, 1] },
];

// Premiere draws audio rectified: bars rise from the floor of the clip.
const BARS = 520;
const WAVE = Array.from({ length: BARS + 60 }, (_, i) => {
  const swell = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.11) * Math.sin(i * 0.037 + 0.6));
  return `M${i}.5 10V${(10 - Math.max(0.4, 10 * swell * rand())).toFixed(1)}`;
}).join("");

/** Ready-made edits, each 0 to 1, for sequences whose length is only known in the browser. */
export const EDITS = Array.from({ length: 3 }, () =>
  lay(0, 1, 0.012, 0.13, 0.02, [IRIS, VIOLET, VIOLET, CERULEAN, MANGO, ROSE], camera),
);
export const SOUND = CARIBBEAN;

const percent = (n: number) => `${(n * 100).toFixed(2)}%`;

export const LOCK = "M2.5 4.6h5v3.9h-5zM3.6 4.6V3a1.4 1.4 0 0 1 2.8 0v1.6";
const EYE = "M1 5s1.5-2.7 4-2.7S9 5 9 5 7.5 7.7 5 7.7 1 5 1 5zM5 4.2v1.6";
const SNAP = "M2 1.5V5a3 3 0 0 0 6 0V1.5H6.4V5a1.4 1.4 0 0 1-2.8 0V1.5zM2 3.2h1.6M6.4 3.2H8";
const LINK = "M4 6l2-2M4.8 2.8l.9-.9a1.7 1.7 0 0 1 2.4 2.4l-.9.9M5.2 7.2l-.9.9a1.7 1.7 0 0 1-2.4-2.4l.9-.9";
const MARKER = "M2.6 1.5h4.8v4.6L5 8.5 2.6 6.1z";

/** Toolbar icons that sit beside the play button. Snap and Linked Selection are on by default. */
export const ToolIcons = () => (
  <span aria-hidden className="flex items-center gap-2 text-[#8f8f8f] max-md:hidden">
    <Icon d={SNAP} className="text-[#4b9cf5]" />
    <Icon d={LINK} className="text-[#4b9cf5]" />
    <Icon d={MARKER} />
  </span>
);

const Header = ({ track: { id, height, on }, audio }: { track: Track; audio?: boolean }) => (
  <div
    className="flex items-center justify-center gap-1.5 border-b border-[#161616] bg-[#2a2a2a] leading-none text-[#9c9c9c] md:justify-start md:px-1.5"
    style={{ height }}
  >
    <span className={`w-4 rounded-[1px] text-center leading-2.75 max-md:hidden ${on ? "bg-[#2f6fc2] text-white" : ""}`}>
      {on && id}
    </span>
    <Icon d={LOCK} className="max-md:hidden" />
    <span className={`w-4 rounded-[1px] text-center leading-2.75 ${on ? "bg-[#2f6fc2] text-white" : "bg-[#3a3a3a]"}`}>
      {id}
    </span>
    {audio ? (
      <span className="flex gap-1.5 max-md:hidden">
        <b className="font-medium">M</b>
        <b className="font-medium">S</b>
      </span>
    ) : (
      <Icon d={EYE} className="max-md:hidden" />
    )}
    {id === "C1" && <span className="max-md:hidden">Subtitle</span>}
  </div>
);

const Lane = ({ track: { clips, fades, wave } }: { track: Track }) => {
  const mask = useId();
  return (
    <>
      {clips.map(({ at, len, color, name }) => (
        <div
          key={at}
          className="absolute inset-y-px overflow-hidden rounded-xs border-r border-black/70 text-[8px] leading-2.5 whitespace-nowrap text-black/85 shadow-[inset_0_1px_0_rgb(255_255_255/0.3)]"
          style={{ left: percent(at), width: percent(len), backgroundColor: color }}
        >
          {len > 0.018 && (
            <i className="mx-0.5 inline-block rounded-[1px] bg-black/45 px-0.5 text-[6px] leading-1.75 text-white not-italic">
              fx
            </i>
          )}
          {len > 0.03 && name}
        </div>
      ))}
      {wave !== undefined && (
        <svg
          viewBox={`${wave} 0 ${BARS} 10`}
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-px h-[60%] w-full stroke-[#0a4a33]/85"
        >
          {/* Clipped to the clips so nothing is drawn in the gaps. */}
          <clipPath id={mask}>
            {clips.map(({ at, len }) => (
              <rect key={at} x={(wave + at * BARS).toFixed(1)} width={(len * BARS).toFixed(1)} height="10" />
            ))}
          </clipPath>
          <g clipPath={`url(#${mask})`}>
            {wave === 0 ? <path id="edit-wave" d={WAVE} strokeWidth="0.75" /> : <use href="#edit-wave" strokeWidth="0.75" />}
          </g>
        </svg>
      )}
      {fades?.map((at) => (
        <span
          key={at}
          className="absolute inset-y-px w-[1.1%] -translate-x-1/2 rounded-[1px] border border-black/60 bg-[linear-gradient(to_top_right,#cec195_46%,#4d4838_47%_53%,#a89c74_54%)]"
          style={{ left: at === 1 ? "99.45%" : percent(at) }}
        />
      ))}
    </>
  );
};

export const Row = ({ track, children }: { track: Track; children?: ReactNode }) => (
  <div className="relative border-b border-[#161616] bg-[#232323]" style={{ height: track.height }}>
    {children ?? <Lane track={track} />}
  </div>
);

/** Ticks with a timecode every `step` seconds. `className` sets the height, and `--tick` the length of the long ticks. */
export const Ruler = ({ seconds, step, className = "" }: { seconds: number; step: number; className?: string }) => (
  <div className={`relative ${className}`}>
    <div
      className="absolute inset-x-0 bottom-[3px] h-[5px]"
      style={{ background: `repeating-linear-gradient(90deg, #6a6a6a 0 1px, transparent 1px ${percent(step / seconds / 10)})` }}
    />
    {Array.from({ length: seconds / step }, (_, i) => (
      <span
        key={i}
        className="absolute bottom-[3px] h-(--tick) border-l border-[#8a8a8a] pl-1 leading-[9px] tabular-nums"
        style={{ left: percent((i * step) / seconds) }}
      >
        {timecode(i * step * FPS).slice(3)}
      </span>
    ))}
    {/* Render bar: yellow plays, red needs rendering, green is done. */}
    <div className="absolute inset-x-0 bottom-0 h-0.5 bg-[linear-gradient(90deg,#c9b52e_0_42%,#b8383a_42%_70%,#3fa04b_70%)]" />
  </div>
);

/** The caption track: one named clip per chapter, the current one lit. */
export const Chapters = ({
  chapters,
  active,
  height = CAPTIONS.height,
}: {
  chapters: readonly Chapter[];
  active?: Chapter;
  height?: number;
}) => (
  <Row track={{ ...CAPTIONS, height }}>
    {chapters.map((chapter) => (
      <div
        key={chapter.name}
        className={`absolute inset-y-px overflow-hidden rounded-[2px] border-r border-black/70 px-1.5 font-medium whitespace-nowrap ${
          chapter === active ? "bg-ember text-black" : "bg-[#6b3f2c] text-white/85"
        }`}
        style={{
          left: percent(chapter.span[0]),
          width: percent(chapter.span[1] - chapter.span[0]),
          fontSize: Math.min(10, height - 4),
          lineHeight: `${height - 3}px`,
        }}
      >
        {chapter.name}
      </div>
    ))}
  </Row>
);

/**
 * `controls` is the timecode/play cell. `children` (playhead, scrubber) are laid over the
 * ruler and lanes, sharing their 0..100% axis.
 */
export const EditTracks = ({
  stages,
  active,
  seconds,
  controls,
  children,
}: {
  stages: readonly Stage[];
  active: Stage;
  seconds: number;
  controls: ReactNode;
  children: ReactNode;
}) => (
  <div className="relative bg-[#1d1d1d] pb-1 font-sans text-[9px] text-[#a8a8a8]">
    <PanelTab>Story_Final_v7</PanelTab>
    <div className="absolute top-0 right-3 z-10 flex h-[22px] items-center gap-2 md:top-[22px] md:right-auto md:left-0 md:h-8 md:w-32 md:flex-col md:items-start md:gap-0 md:px-2">
      {controls}
    </div>

    <div className="flex">
      <div aria-hidden className="w-8 shrink-0 pt-6 md:w-32 md:pt-8">
        {VIDEO.map((track) => (
          <Header key={track.id} track={track} />
        ))}
        <div className="h-[3px] bg-[#111]" />
        {AUDIO.map((track) => (
          <Header key={track.id} track={track} audio />
        ))}
      </div>
      <div className="relative mr-4 flex-1 has-focus-visible:outline-1 has-focus-visible:outline-[#4b9cf5]">
        <div aria-hidden>
          <Ruler seconds={seconds} step={2} className="h-6 [--tick:13px] md:h-8 md:[--tick:17px]" />
          {VIDEO.map((track) =>
            track === CAPTIONS ? (
              // Captions sit above the "not played yet" shade so every stage name stays readable.
              <div key={track.id} className="relative z-10">
                <Chapters chapters={stages} active={active} />
              </div>
            ) : (
              <Row key={track.id} track={track} />
            ),
          )}
          <div className="h-[3px] bg-[#111]" />
          {AUDIO.map((track) => (
            <Row key={track.id} track={track} />
          ))}
        </div>
        {children}
      </div>
    </div>

    {/* Zoom bar, zoomed out to show the whole sequence. */}
    <div aria-hidden className="mt-1 mr-4 ml-8 flex h-[7px] justify-between rounded-full bg-[#4a4a4a] md:ml-32">
      <span className="size-[7px] rounded-full border border-[#9c9c9c] bg-[#1d1d1d]" />
      <span className="size-[7px] rounded-full border border-[#9c9c9c] bg-[#1d1d1d]" />
    </div>
  </div>
);
