// Procedural tree rendered with raw WebGL2. Every vertex stores the playhead time
// (0..1) at which it is "born", so scrubbing is just moving one uniform.

/** Growth phases in playhead time. The timeline clips and the geometry share these. */
export const PHASES = {
  roots: [0, 0.24],
  trunk: [0.24, 0.42],
  branches: [0.42, 0.7],
  bloom: [0.58, 1],
} as const;

type V3 = [number, number, number];

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V3, b: V3) => add(a, b, -1);
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// Seeded so the tree is the same tree on every visit.
export function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Foliage pads: x, y, z, radius. This is the silhouette; edit it to reshape the canopy.
const PADS: [number, number, number, number][] = [
  [-0.22, 2.12, 0, 0.36],
  [0.22, 2.08, 0.05, 0.32],
  [-0.62, 1.72, 0.05, 0.36],
  [0.58, 1.76, -0.05, 0.34],
  [0.02, 1.68, 0.42, 0.34],
  [0.0, 1.7, -0.45, 0.4],
  [-0.92, 1.22, 0, 0.36],
  [-0.55, 1.08, 0.32, 0.32],
  [0.95, 1.4, 0.05, 0.33],
  [0.68, 1.12, 0.25, 0.32],
  [0.45, 1.2, -0.45, 0.34],
  [-0.4, 1.25, -0.45, 0.34],
];

function buildGeometry() {
  const rand = mulberry32(11);
  const inSphere = (): V3 => {
    for (;;) {
      const p: V3 = [rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1];
      if (dot(p, p) <= 1) return p;
    }
  };

  // --- Skeleton: hand-placed trunk, then space colonization towards the pads ---
  const pos: V3[] = [];
  const parent: number[] = [];
  const dist: number[] = [];
  const push = (p: V3, par: number) => {
    pos.push(p);
    parent.push(par);
    dist.push(par < 0 ? 0 : dist[par] + Math.hypot(...sub(p, pos[par])));
    return pos.length - 1;
  };

  const TRUNK = 18;
  for (let i = 0; i < TRUNK; i++) {
    const s = i / (TRUNK - 1);
    push([0.1 * Math.sin(s * 4.4) - 0.02, -0.08 + s * 0.92, 0.05 * Math.sin(s * 3)], i - 1);
  }
  const trunkLength = dist[TRUNK - 1];

  const targets = PADS.flatMap(([x, y, z, r]) =>
    Array.from({ length: 130 }, () => {
      const p = add([x, y, z], inSphere(), r);
      return { p, near: -1, d: Infinity };
    }),
  );
  const visit = (i: number) => {
    // Hot loop (~6M runs), so no vector helpers here.
    const [x, y, z] = pos[i];
    for (const t of targets) {
      const dx = t.p[0] - x;
      const dy = t.p[1] - y;
      const dz = t.p[2] - z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < t.d) {
        t.d = d;
        t.near = i;
      }
    }
  };
  for (let i = TRUNK - 5; i < TRUNK; i++) visit(i);
  for (let iter = 0; iter < 90; iter++) {
    const pull = new Map<number, V3>();
    for (const t of targets) {
      if (t.d < 0.07 ** 2) continue;
      pull.set(t.near, add(pull.get(t.near) ?? [0, 0, 0], norm(sub(t.p, pos[t.near]))));
    }
    if (!pull.size) break;
    for (const [i, sum] of pull) {
      const dir = norm(add(norm(sum), inSphere(), 0.45));
      visit(push(add(pos[i], dir, 0.045), i));
    }
  }

  // Pipe model: a limb is as thick as everything it carries.
  const kids: number[][] = pos.map(() => []);
  for (let i = 1; i < pos.length; i++) kids[parent[i]].push(i);
  const radius = new Array<number>(pos.length);
  for (let i = pos.length - 1; i >= 0; i--) {
    const sum = kids[i].reduce((s, k) => s + radius[k] ** 2.3, 0);
    radius[i] = Math.max(0.0042, sum ** (1 / 2.3));
  }
  for (let i = 0; i < TRUNK; i++) {
    const s = i / (TRUNK - 1);
    radius[i] = 0.075 + 0.11 * (1 - s) ** 3.5;
  }
  const maxDist = dist.reduce((a, b) => Math.max(a, b), 0);
  const birth = dist.map((d, i) =>
    i < TRUNK
      ? lerp(PHASES.trunk[0], PHASES.trunk[1], d / trunkLength)
      : lerp(
          PHASES.branches[0],
          PHASES.branches[1] - 0.04,
          Math.min(1, (d - trunkLength) / (maxDist - trunkLength) / 0.85),
        ),
  );

  // --- Tubes ---
  const verts: number[] = []; // center3 normal3 radius birth around along
  const index: number[] = [];
  const tube = (pts: V3[], rs: number[], bs: number[], sides: number) => {
    const phase = rand() * 50;
    let n: V3 = Math.abs(norm(sub(pts[1], pts[0]))[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let along = phase;
    pts.forEach((p, i) => {
      const t = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
      n = norm(add(n, t, -dot(n, t)));
      const b = cross(t, n);
      if (i) along += Math.hypot(...sub(p, pts[i - 1]));
      const base = verts.length / 10;
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * Math.PI * 2;
        const dir = add(add([0, 0, 0], n, Math.cos(a)), b, Math.sin(a));
        verts.push(p[0], p[1], p[2], dir[0], dir[1], dir[2], rs[i], bs[i], a, along);
        if (i && s) {
          const c = base + s;
          const d = c - sides - 1;
          index.push(c, c - 1, d, d, c - 1, d - 1);
        }
      }
    });
  };

  // Follow the thickest child so each limb is one continuous tube.
  const starts = [0];
  while (starts.length) {
    const start = starts.pop()!;
    const chain = parent[start] >= 0 ? [parent[start], start] : [start];
    for (let i = start; kids[i].length; ) {
      const [main, ...rest] = [...kids[i]].sort((a, b) => radius[b] - radius[a]);
      starts.push(...rest);
      chain.push(main);
      i = main;
    }
    if (chain.length < 2) continue;
    // A side limb starts inside its parent, so it must not inherit the parent's girth.
    const rs = chain.map((i, k) => (k === 0 && start ? radius[start] * 1.15 : radius[i]));
    tube(chain.map((i) => pos[i]), rs, chain.map((i) => birth[i]), start ? 6 : 20);
  }

  // Roots pour over a mound from the trunk outwards.
  const mound = (r: number) => 0.1 - 0.62 * r ** 0.78;
  const ROOTS = 330;
  for (let k = 0; k < ROOTS; k++) {
    const from = k < 90 ? 0.04 : 0.1 + rand() * 1.7;
    const length = k < 90 ? 1.5 + rand() * 1.6 : 0.5 + rand() * 1.1;
    const thick = (k < 90 ? 0.03 + rand() * 0.028 : 0.012 + rand() * 0.02) * (1 - from * 0.2);
    const wobble = [rand() * 9, rand() * 9, 3 + rand() * 5, 7 + rand() * 8];
    let a = rand() * Math.PI * 2;
    const pts: V3[] = [];
    const rs: number[] = [];
    const bs: number[] = [];
    const steps = Math.round(length / 0.045);
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      const r = from + s * length;
      a += ((Math.sin(r * wobble[2] + wobble[0]) + Math.sin(r * wobble[3] + wobble[1])) * 0.028) / (r + 0.25);
      const hump = Math.sin(r * wobble[3] + wobble[0]) * 0.022 + (k % 5) * 0.006;
      pts.push([Math.cos(a) * r, mound(r) + hump, Math.sin(a) * r]);
      rs.push(thick * (1 - s) ** 0.6 + 0.002);
      bs.push(lerp(PHASES.roots[0] + 0.01, PHASES.roots[1], Math.min(1, r / 2.6)));
    }
    tube(pts, rs, bs, 7);
  }

  // --- Points: leaves (opaque), then embers (additive) ---
  const points: number[] = []; // pos3 normal3 size birth seed
  const embers: number[] = [];
  for (let i = TRUNK; i < pos.length; i++) {
    if (radius[i] > 0.011) continue;
    const pad = PADS.reduce((best, p) =>
      Math.hypot(...sub(pos[i], [p[0], p[1], p[2]])) / p[3] <
      Math.hypot(...sub(pos[i], [best[0], best[1], best[2]])) / best[3]
        ? p
        : best,
    );
    for (let k = 0; k < 15; k++) {
      const p = add(pos[i], inSphere(), 0.062);
      const n = norm(add(norm(sub(p, [pad[0], pad[1] - 0.08, pad[2]])), inSphere(), 0.55));
      const reach = (dist[i] - trunkLength) / (maxDist - trunkLength);
      const born = lerp(PHASES.bloom[0], PHASES.bloom[1] - 0.12, reach * 0.65 + rand() * 0.35);
      points.push(...p, ...n, 0.008 + rand() ** 2 * 0.013, born, rand());
      if (rand() < 0.028) embers.push(...add(p, n, 0.02), ...n, 0.022 + rand() * 0.03, born + 0.03, rand());
    }
  }
  const leafCount = points.length / 9;
  for (let k = 0; k < 420; k++) {
    // Sparks caught in the roots.
    const r = 0.1 + rand() ** 1.5 * 2.2;
    const a = rand() * Math.PI * 2;
    embers.push(
      Math.cos(a) * r, mound(r) + 0.04, Math.sin(a) * r, 0, 1, 0,
      0.014 + rand() * 0.022, PHASES.roots[1] * Math.min(1, r / 2.6) + 0.02, rand(),
    );
  }
  const emberCount = embers.length / 9;
  for (let k = 0; k < 260; k++) {
    // Drifting dust; negative seed tells the shader to float it.
    const p = inSphere();
    embers.push(p[0] * 2.1, p[1] * 1.4 + 0.7, p[2] * 1.2, 0, 1, 0, 0.01 + rand() * 0.016, 0.3 + rand() * 0.5, -rand() - 0.001);
  }
  const dustCount = embers.length / 9 - emberCount;

  return {
    verts: new Float32Array(verts),
    index: new Uint32Array(index),
    points: new Float32Array([...points, ...embers]),
    leafCount,
    glowCount: emberCount + dustCount,
  };
}

const COMMON = /* glsl */ `#version 300 es
precision highp float;
uniform float uT, uTime, uYaw, uFocal, uAspect, uPx, uCenter;
const vec3 EMBER = vec3(1.0, 0.40, 0.14);
`;

const VERTEX_COMMON = /* glsl */ `${COMMON}
vec3 sway(vec3 p) {
  float k = 0.012 * pow(max(p.y, 0.0), 1.6);
  return p + vec3(sin(uTime * 0.9 + p.y * 1.7 + p.z), 0.0, cos(uTime * 0.7 + p.x * 2.0)) * k;
}
vec4 project(vec3 p) {
  p.y -= uCenter;
  float c = cos(uYaw), s = sin(uYaw);
  p = vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
  const float tc = 0.9888, ts = 0.1494; // camera looks down ~8.6deg
  p = vec3(p.x, tc * p.y - ts * p.z, ts * p.y + tc * p.z);
  float d = 7.0 - p.z;
  return vec4(p.x * uFocal / uAspect, p.y * uFocal, (d - 7.0) * 0.2 * d, d);
}
`;

const TUBE_VS = /* glsl */ `${VERTEX_COMMON}
layout(location = 0) in vec3 aCenter;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aData; // radius birth around along
out vec3 vPos, vNormal;
out vec3 vData; // birth around along
void main() {
  float born = smoothstep(aData.y, aData.y + 0.035, uT);
  float girth = mix(0.4, 1.0, smoothstep(aData.y, aData.y + 0.45, uT));
  float gnarl = 1.0 + 0.16 * sin(aData.z * 5.0 + aData.w * 9.0) + 0.1 * sin(aData.z * 9.0 - aData.w * 21.0);
  vPos = sway(aCenter) + aNormal * aData.x * gnarl * girth * born;
  vNormal = aNormal;
  vData = aData.yzw;
  gl_Position = project(vPos);
}`;

const TUBE_FS = /* glsl */ `${COMMON}
in vec3 vPos, vNormal, vData;
out vec4 color;
void main() {
  if (vData.x > uT) discard;
  vec3 n = normalize(vNormal);
  vec3 view = vec3(-sin(uYaw), 0.15, cos(uYaw));
  float rim = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 2.2);
  float groove = 0.5 + 0.5 * sin(vData.y * 7.0 + vData.z * 15.0 + 2.0 * sin(vData.z * 31.0));
  groove = mix(0.45, 1.15, groove * groove);

  // A hot light at the foot of the trunk, a softer one inside the canopy.
  vec3 toFoot = vec3(0.1, 0.22, 0.28) - vPos;
  float df = length(toFoot);
  float foot = (0.35 + max(dot(n, toFoot / df), 0.0)) / (1.0 + 5.5 * df * df);
  vec3 toHeart = vec3(0.12, 1.35, 0.1) - vPos;
  float dh = length(toHeart);
  float heart = (0.3 + max(dot(n, toHeart / dh), 0.0)) / (1.0 + 5.0 * dh * dh);

  float lit = foot * (0.7 + 2.6 * rim) + heart * smoothstep(0.35, 0.8, uT) * (0.35 + 1.1 * rim);
  vec3 c = EMBER * lit * groove * 1.25;
  c += vec3(1.0, 0.75, 0.45) * pow(lit * groove, 3.0) * 0.5;
  c += vec3(0.05, 0.042, 0.038) * (0.3 + 0.7 * max(n.y, 0.0)) * groove;

  // The growing tip burns.
  c += vec3(1.0, 0.62, 0.3) * exp(-(uT - vData.x) * 45.0) * step(uT, 0.995);

  float r = length(vPos.xz);
  float fade = vPos.y > 0.12 ? 1.0 : smoothstep(2.9, 0.9, r) * smoothstep(-1.25, -0.6, vPos.y);
  color = vec4(c * fade, fade);
}`;

const POINT_VS = /* glsl */ `${VERTEX_COMMON}
uniform float uGlow;
layout(location = 0) in vec3 aCenter;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aData; // size birth seed
out vec3 vColor;
void main() {
  float seed = abs(aData.z);
  float born = smoothstep(aData.y, aData.y + 0.07, uT);
  vec3 p = aCenter;
  if (aData.z < 0.0) {
    float life = fract(uTime * 0.035 * (0.6 + seed) + seed * 7.0);
    p += vec3(sin(uTime * 0.4 + seed * 40.0) * 0.12, life * 0.9 - 0.45, 0.0);
    born *= sin(life * 3.14159);
  } else {
    p = sway(p);
    p.y -= (1.0 - born) * 0.03 * step(0.5, p.y);
  }
  gl_Position = project(p);

  vec3 toHeart = vec3(0.14, 1.2, 0.15) - p;
  float dh = length(toHeart);
  float inner = max(dot(aNormal, toHeart / dh) + 0.25, 0.0) / (1.0 + 3.6 * dh * dh);
  float under = max(-aNormal.y + 0.15, 0.0) / (1.0 + 1.6 * dot(p - vec3(0.0, 0.5, 0.0), p - vec3(0.0, 0.5, 0.0)));
  float sky = pow(max(aNormal.y * 0.55 + aNormal.z * 0.3 + 0.3, 0.0), 1.6);
  vec3 leaf = vec3(0.40, 0.355, 0.335) * sky * (0.35 + 0.75 * seed);
  leaf += EMBER * (inner * 1.9 + under * 0.85) * (0.45 + seed);
  leaf += vec3(1.0, 0.6, 0.3) * (1.0 - born) * born * 2.4;

  float flicker = 0.65 + 0.35 * sin(uTime * (0.8 + seed * 2.2) + seed * 60.0);
  float reach = smoothstep(2.6, 0.4, length(p.xz));
  vec3 glow = mix(EMBER, vec3(1.0, 0.72, 0.45), seed * 0.6) * flicker * reach * born;

  vColor = mix(leaf, glow, uGlow);
  gl_PointSize = aData.x * mix(born, 1.0, uGlow) * uPx * uFocal / gl_Position.w;
  if (born <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

const POINT_FS = /* glsl */ `${COMMON}
uniform float uGlow;
in vec3 vColor;
out vec4 color;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float core = pow(1.0 - d, 2.5) * 1.5;
  color = mix(vec4(vColor, 1.0), vec4(vColor * core, 0.0), uGlow);
}`;

function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(p, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getShaderInfoLog(s) ?? "shader failed to compile");
    }
  }
  gl.linkProgram(p);
  const loc = (name: string) => gl.getUniformLocation(p, name);
  return {
    p,
    uniforms: ["uT", "uTime", "uYaw", "uFocal", "uAspect", "uPx", "uCenter"].map(loc),
    glow: loc("uGlow"),
  };
}

function vao(gl: WebGL2RenderingContext, data: Float32Array, sizes: number[]) {
  const v = gl.createVertexArray();
  gl.bindVertexArray(v);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const stride = sizes.reduce((a, b) => a + b) * 4;
  sizes.reduce((offset, size, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, offset);
    return offset + size * 4;
  }, 0);
  return v;
}

/**
 * Draws the tree into `canvas`, following `playhead()` (0..1). Returns a cleanup.
 * ponytail: no WebGL2 or a lost context just leaves the area black; add a poster image if that ever matters.
 */
export function mountTree(canvas: HTMLCanvasElement, playhead: () => number) {
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) return () => {};

  const geo = buildGeometry();
  const tubes = program(gl, TUBE_VS, TUBE_FS);
  const dots = program(gl, POINT_VS, POINT_FS);
  const tubeVao = vao(gl, geo.verts, [3, 3, 4]);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.index, gl.STATIC_DRAW);
  const dotVao = vao(gl, geo.points, [3, 3, 3]);

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let raf = 0;
  let last = 0;
  let time = 0;
  let t = playhead();
  let look = 0;
  let lookTarget = 0;

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!still) time += dt;
    t += (playhead() - t) * (1 - Math.exp(-dt * 14));
    look += (lookTarget - look) * (1 - Math.exp(-dt * 3));

    const dpr = Math.min(devicePixelRatio, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const aspect = w / h;
    // Scrubbing also moves the camera a little, like a slow push around the subject.
    // With reduced motion the tree still grows, but the camera does not swing around it.
    const yaw = still ? 0 : (1 - t) * 0.7 + look * 0.22;
    // Narrow canvases fit the whole tree by width. Wide, short ones zoom in and crane up instead:
    // the shot opens on the roots, then rises with the trunk to frame the canopy.
    const wide = Math.min(1, Math.max(0, (aspect - 0.85) / 0.65));
    const focal = 3.55 * Math.min(1, aspect / 0.85) * lerp(1, 1.32, wide);
    const rise = Math.min(1, Math.max(0, (t - 0.2) / 0.55));
    const center = lerp(0.74, lerp(0.3, 1.05, rise * rise * (3 - 2 * rise)), wide);
    const values = [t, time, yaw, focal, aspect, h / 2, center];

    gl.viewport(0, 0, w, h);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    gl.useProgram(tubes.p);
    tubes.uniforms.forEach((u, i) => gl.uniform1f(u, values[i]));
    gl.bindVertexArray(tubeVao);
    gl.drawElements(gl.TRIANGLES, geo.index.length, gl.UNSIGNED_INT, 0);

    gl.useProgram(dots.p);
    dots.uniforms.forEach((u, i) => gl.uniform1f(u, values[i]));
    gl.bindVertexArray(dotVao);
    gl.uniform1f(dots.glow, 0);
    gl.drawArrays(gl.POINTS, 0, geo.leafCount);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    gl.uniform1f(dots.glow, 1);
    gl.drawArrays(gl.POINTS, geo.leafCount, geo.glowCount);
  };

  // Only burn GPU while the hero is on screen.
  const visible = new IntersectionObserver((entries) => {
    cancelAnimationFrame(raf);
    // Several changes can arrive in one batch; only the latest is true now.
    if (entries[entries.length - 1].isIntersecting) raf = requestAnimationFrame(frame);
  });
  visible.observe(canvas);

  const onMove = (e: PointerEvent) => {
    if (!still && e.pointerType === "mouse") lookTarget = (e.clientX / innerWidth) * 2 - 1;
  };
  addEventListener("pointermove", onMove, { passive: true });

  return () => {
    cancelAnimationFrame(raf);
    visible.disconnect();
    removeEventListener("pointermove", onMove);
  };
}
