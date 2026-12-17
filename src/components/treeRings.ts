import { mulberry32 } from "./storyTree";

/** Paints a glowing cross-section of the hero's tree: growth rings that double as record grooves. */
export function drawRings(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d");
  if (!c) return;
  const size = (canvas.width = canvas.height = 1000);
  const R = size / 2;
  const TAU = Math.PI * 2;
  const rand = mulberry32(5);
  c.translate(R, R);

  // One slow wobble shared by every ring, growing outwards, so they nest like real growth.
  const waves = [2, 3, 5, 8, 13].map((k) => ({ k, amp: (0.034 * rand() + 0.008) / Math.sqrt(k), phase: rand() * TAU }));
  const radius = (a: number, r: number) =>
    R * r * (1 + waves.reduce((sum, w) => sum + w.amp * Math.sin(w.k * a + w.phase + r * 1.6), 0) * r);
  const point = (a: number, r: number) => [Math.cos(a) * radius(a, r), Math.sin(a) * radius(a, r)] as const;
  const outline = (r: number, rough = 0) => {
    c.beginPath();
    for (let i = 0; i < 360; i++) c.lineTo(...point((i / 360) * TAU, r + (rand() - 0.5) * rough));
    c.closePath();
  };

  // Bark, then heartwood.
  outline(0.955, 0.012);
  c.fillStyle = "#0b0706";
  c.fill();
  c.strokeStyle = "rgb(240 135 90 / 0.5)";
  c.lineWidth = 2;
  c.stroke();
  outline(0.92, 0.006);
  const wood = c.createRadialGradient(0, 0, 0, 0, 0, R);
  wood.addColorStop(0, "#7a3413");
  wood.addColorStop(0.45, "#33160a");
  wood.addColorStop(1, "#120906");
  c.fillStyle = wood;
  c.fill();

  // Rings, stroked in short arcs so light catches them unevenly.
  const ARCS = 150;
  for (let r = 0.2; r < 0.915; r += 0.0055 + rand() ** 2 * 0.017) {
    const heat = 0.22 + 0.78 * (1 - r) ** 1.1;
    const weight = 0.6 + rand() ** 3 * 2.6;
    const drift = rand() * TAU;
    const strength = 0.35 + rand() * 0.65;
    for (let i = 0; i < ARCS; i++) {
      const a = (i / ARCS) * TAU;
      const light = 0.55 + 0.45 * Math.sin(a * 3 + drift) * Math.sin(a * 7 - drift);
      c.beginPath();
      c.moveTo(...point(a, r));
      c.lineTo(...point(a + (TAU / ARCS) * 1.08, r));
      c.strokeStyle = `rgb(${205 + 50 * heat} ${88 + 92 * heat} ${42 + 70 * heat} / ${heat * strength * light})`;
      c.lineWidth = weight;
      c.stroke();
    }
  }

  // Drying cracks with embers still burning inside.
  for (let k = 0; k < 7; k++) {
    let a = (k / 7) * TAU + rand() * 0.7;
    const to = 0.6 + rand() * 0.3;
    c.beginPath();
    for (let r = 0.3 + rand() * 0.25; r < to; r += 0.016) {
      a += (rand() - 0.5) * 0.045;
      c.lineTo(...point(a, r));
    }
    c.shadowColor = "#ff8a3c";
    c.shadowBlur = 16;
    c.strokeStyle = "#ffb066";
    c.lineWidth = 2.4;
    c.stroke();
    c.shadowBlur = 0;
    c.strokeStyle = "#1a0a04";
    c.lineWidth = 1;
    c.stroke();
  }
}
