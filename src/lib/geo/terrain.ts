import type { CameraState, ProjectedPoint } from "./map-engine";

type Project = (
  lon: number,
  lat: number,
  height: number,
  w: number,
  h: number,
  camera: CameraState,
) => ProjectedPoint;
const width = 1024,
  height = 384;
const atlas = new Uint8Array(width * height);
let ready = false,
  loading = false;
export const terrainReady = () => ready;
let layer: HTMLCanvasElement | undefined;
let lastKey = "";
const colors = new Uint8ClampedArray(width * height * 3);

export function elevation(lon: number, lat: number, fallback: number) {
  const x = Math.round((lon - 25) * 50),
    y = Math.round((43 - lat) * 50);
  const v =
    x >= 0 && x < width && y >= 0 && y < height ? atlas[y * width + x] : 0;
  return v ? (v - 1) * 20 : fallback;
}

const stops = [
  [0, 38, 133, 103],
  [300, 110, 172, 91],
  [750, 190, 192, 102],
  [1150, 224, 178, 99],
  [1700, 198, 129, 72],
  [2300, 157, 105, 84],
  [2900, 181, 166, 144],
  [3500, 246, 249, 248],
  [5200, 255, 255, 255],
];

// Outside the border the raster has no value. Average land only, including
// for the vertices just beyond the outline. The texture clips the final edge.
const meshHeight = new Float32Array(width * height);
function prepareMesh(step: number) {
  for (let y = 0; y < height; y += step)
    for (let x = 0; x < width; x += step) {
      let total = 0,
        count = 0;
      for (let v = Math.max(0, y - 8); v <= Math.min(y + 8, height - 1); v++) {
        for (let u = Math.max(0, x - 8); u <= Math.min(x + 8, width - 1); u++) {
          const sample = atlas[v * width + u];
          if (!sample) continue;
          const weight = (9 - Math.abs(x - u)) * (9 - Math.abs(y - v));
          total += (sample - 1) * 20 * weight;
          count += weight;
        }
      }
      meshHeight[y * width + x] = count ? total / count : 0;
    }
}

function shade() {
  for (let i = 0; i < atlas.length; i++) {
    if (!atlas[i]) continue;
    const z = (atlas[i] - 1) * 20;
    const hi = stops.findIndex((stop) => stop[0] > z);
    const a = stops[hi - 1],
      b = stops[hi];
    const t = (z - a[0]) / (b[0] - a[0]);
    const slope =
      (atlas[i + 1] || atlas[i]) -
      (atlas[i - 1] || atlas[i]) +
      (atlas[i + width] || atlas[i]) -
      (atlas[i - width] || atlas[i]);
    const light = 1 + 0.43 * Math.tanh(slope / 11);
    for (let c = 0; c < 3; c++)
      colors[3 * i + c] = (a[c + 1] * (1 - t) + b[c + 1] * t) * light;
  }
}

function load() {
  loading = true;
  fetch("/turkiye-dem.bin")
    .then(async (res) => {
      if (!res.ok) return;
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length !== atlas.length) return;
      atlas.set(bytes);
      prepareMesh(5);
      prepareMesh(8);
      shade();
      ready = true;
    })
    .catch(() => {
      /* Offline clients retain the seven-region model. */
    });
}

type Vertex = ProjectedPoint & { u: number; v: number };

// Depth-tested triangles share a mesh; sample the finer relief texture per pixel.
function triangle(
  a: Vertex,
  b: Vertex,
  c: Vertex,
  frame: ImageData,
  depth: Float32Array,
) {
  const { width: w, height: h, data } = frame;
  const x0 = Math.max(0, Math.ceil(Math.min(a.sx, b.sx, c.sx)));
  const x1 = Math.min(w - 1, Math.floor(Math.max(a.sx, b.sx, c.sx)));
  const y0 = Math.max(0, Math.ceil(Math.min(a.sy, b.sy, c.sy)));
  const y1 = Math.min(h - 1, Math.floor(Math.max(a.sy, b.sy, c.sy)));
  const dx = b.sx - a.sx,
    dy = b.sy - a.sy,
    ex = c.sx - a.sx,
    ey = c.sy - a.sy;
  const det = dx * ey - dy * ex;
  if (Math.abs(det) < 1e-6) return;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const s = ((x - a.sx) * ey - (y - a.sy) * ex) / det;
      const t = (dx * (y - a.sy) - dy * (x - a.sx)) / det;
      if (s < -1e-6 || t < -1e-6 || s + t > 1.000001) continue;
      const p = y * w + x,
        r = 1 - s - t;
      const z = r * a.depth + s * b.depth + t * c.depth;
      if (z >= depth[p]) continue;
      const u = Math.round(r * a.u + s * b.u + t * c.u);
      const v = Math.round(r * a.v + s * b.v + t * c.v);
      const sample = v * width + u;
      if (!atlas[sample]) continue;
      depth[p] = z;
      for (let k = 0; k < 3; k++) data[4 * p + k] = colors[3 * sample + k];
      data[4 * p + 3] = 255;
    }
}

export function drawTerrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cam: CameraState,
  project: Project,
) {
  if (!loading) load();
  if (!ready) return false;
  layer ??= document.createElement("canvas");
  const key = JSON.stringify([w, h, cam]);
  if (key !== lastKey) {
    const surface = layer.getContext("2d");
    if (!surface) return false;
    layer.width = w;
    layer.height = h;
    const frame = surface.createImageData(w, h);
    const depth = new Float32Array(w * h).fill(Infinity);
    const step = w < 650 ? 8 : 5;
    const previous: Vertex[] = [];
    for (let v = 0; v < height; v += step) {
      let left: Vertex | undefined;
      let diagonal: Vertex | undefined;
      for (let u = 0; u < width; u += step) {
        const meters = meshHeight[v * width + u];
        const point = {
          ...project(25 + u / 50, 43 - v / 50, meters, w, h, cam),
          u,
          v,
        };
        const top = previous[u];
        if (top && left && diagonal) {
          triangle(diagonal, top, point, frame, depth);
          triangle(diagonal, left, point, frame, depth);
        }
        diagonal = top;
        previous[u] = left = point;
      }
    }
    surface.putImageData(frame, 0, 0);
    lastKey = key;
  }
  ctx.save();
  ctx.shadowColor = "rgba(0,32,46,.42)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 5;
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
  return true;
}
