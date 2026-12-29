import type { CameraState, ProjectedPoint } from "./map-engine";

type Project = (
  lon: number,
  lat: number,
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
const colors = new Uint8ClampedArray(width * height * 3);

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
      shade();
      ready = true;
      window.dispatchEvent(new Event("atlas-terrain-ready"));
    })
    .catch(() => {
      /* Offline clients retain the seven-region model. */
    });
}

// The relief is fixed north-up. Shade once and reuse the same raster for every pan and zoom.
export function drawTerrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cam: CameraState,
  project: Project,
) {
  if (!loading) load();
  if (!ready) return false;
  if (!layer) {
    const tile = document.createElement("canvas");
    tile.width = width;
    tile.height = height;
    const surface = tile.getContext("2d");
    if (!surface) return false;
    const frame = surface.createImageData(width, height);
    for (let i = 0; i < atlas.length; i++) {
      if (!atlas[i]) continue;
      for (let k = 0; k < 3; k++) frame.data[i * 4 + k] = colors[i * 3 + k];
      frame.data[i * 4 + 3] = 255;
    }
    surface.putImageData(frame, 0, 0);
    layer = tile;
  }
  const start = project(25, 43, w, h, cam);
  const end = project(25 + width / 50, 43 - height / 50, w, h, cam);
  ctx.drawImage(
    layer,
    start.sx,
    start.sy,
    end.sx - start.sx,
    end.sy - start.sy,
  );
  return true;
}
