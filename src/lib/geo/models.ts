import type { GeoItem, GeoTopicSlug } from "./types";

type Point = [number, number, number];
type Face = { points: Point[]; color: number };
const tau = Math.PI * 2;

export function modelKind(topic: GeoTopicSlug, item: GeoItem) {
  const c = item.category;
  switch (topic) {
    case "daglar":
      return c.includes("Volkan")
        ? item.elev >= 2800
          ? "snowVolcano"
          : "volcano"
        : item.elev >= 2800
          ? "snow"
          : "ridge";
    case "orman":
      return /Maki/.test(c)
        ? "shrub"
        : /çam|Ladin|Göknar|Sediri|Ardıç|Çamı/.test(c)
          ? "pine"
          : "grove";
    case "goller":
      return c === "Baraj" ? "dam" : "lake";
    case "akarsular":
      return "river";
    case "ovalar":
      return c === "Delta" ? "delta" : "fields";
    case "platolar":
      return "plateau";
    case "madenler":
      return c === "Bakır"
        ? "copper"
        : /Demir|Krom|Kurşun/.test(c)
          ? "ore"
          : c === "Kükürt"
            ? "sulfur"
            : "crystal";
    case "enerjikayn":
      if (c.startsWith("Rüzgar")) return "wind";
      if (item.id.startsWith("biyokutle")) return "biomass";
      if (c.startsWith("Güneş")) return "solar";
      if (c.startsWith("Hidro")) return "dam";
      if (c === "Nükleer") return "nuclear";
      if (c === "Jeotermal") return "thermal";
      if (c === "Boru Hatları") return "pipeline";
      return "plant";
    case "ekonomi":
      if (c === "Maden & Enerji")
        return item.id === "enerji_petrol_komur" ? "plant" : "crystal";
      if (c === "Hayvancılık") return "barn";
      if (item.id === "seracilik_sebze") return "greenhouse";
      if (c === "Meyve & Yemiş") return "orchard";
      if (item.id === "tutun") return "leaf";
      if (item.id === "hashas") return "poppy";
      if (item.id === "aycicegi") return "sunflower";
      if (item.id === "pamuk") return "cotton";
      return c === "Tahıllar" ? "grain" : "crop";
  }
}
type Kind = ReturnType<typeof modelKind>;
const meshes = new Map<Kind, Face[]>();

function geometry(kind: Kind) {
  const cached = meshes.get(kind);
  if (cached) return cached;
  const faces: Face[] = [];
  function face(color: number, ...points: Point[]) {
    faces.push({ points, color });
  }
  // Stacked rings create faceted cones, cylinders, and tapered landforms.
  function ring(
    x: number,
    y: number,
    z: number,
    r: number,
    n: number,
  ): Point[] {
    return Array.from({ length: n }, (_, i) => [
      x + r * Math.cos((tau * i) / n),
      y,
      z + r * Math.sin((tau * i) / n),
    ]);
  }
  function solid(
    x: number,
    z: number,
    y: number,
    h: number,
    b: number,
    t: number,
    color: number,
    n = 8,
  ) {
    const lo = ring(x, y, z, b, n),
      hi = ring(x, y + h, z, t, n);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      face(color, lo[i], lo[j], hi[j], hi[i]);
    }
    if (t) face(color, ...hi);
  }
  function box(
    x: number,
    z: number,
    y: number,
    w: number,
    d: number,
    h: number,
    color: number,
  ) {
    const corners: Point[] = [
      [x - w / 2, y, z - d / 2],
      [x + w / 2, y, z - d / 2],
      [x + w / 2, y, z + d / 2],
      [x - w / 2, y, z + d / 2],
    ];
    const top: Point[] = corners.map(([a, b, c]) => [a, b + h, c]);
    corners.forEach((v, i) =>
      face(color, v, corners[(i + 1) % 4], top[(i + 1) % 4], top[i]),
    );
    face(color, ...top);
  }
  function crown(x: number, z: number, y: number, r: number, color: number) {
    solid(x, z, y, r * 0.75, r * 0.55, r, color);
    solid(x, z, y + r * 0.75, r * 0.8, r, r * 0.32, color);
  }
  const water = 0x27c6f6,
    grass = 0x85c85a,
    sand = 0xefbb66,
    white = 0xf1fbff;
  const land =
    kind === "lake" || kind === "river" || kind === "delta" || kind === "dam";
  solid(0, 0, -0.15, 0.15, 0.91, 1, 0x704c3d, 12);
  solid(0, 0, 0, 0.09, 1, 0.96, land ? water : grass, 12);
  switch (kind) {
    case "snow":
    case "ridge":
    case "snowVolcano":
    case "volcano": {
      const snowy = kind === "snow" || kind === "snowVolcano";
      const volcano = kind === "volcano" || kind === "snowVolcano";
      solid(0.48, 0.17, 0.09, 0.88, 0.46, 0.04, 0x83899a, 7);
      solid(-0.14, -0.06, 0.09, 0.84, 0.84, 0.4, 0x95674f, 9);
      solid(
        -0.14,
        -0.06,
        0.93,
        0.54,
        0.4,
        volcano ? 0.24 : 0,
        snowy ? white : 0xcca47b,
        9,
      );
      if (volcano) solid(-0.14, -0.06, 1.47, 0.012, 0.18, 0.18, 0x4f342c, 9);
      break;
    }
    case "grove":
    case "pine":
    case "shrub":
    case "orchard":
    case "biomass":
      for (const [x, z, h] of [
        [-0.46, 0.2, 0.83],
        [0.46, 0.21, 0.91],
        [0, -0.26, 1.23],
      ]) {
        solid(x, z, 0.09, 0.6, 0.095, 0.065, 0x86432e);
        if (kind === "pine") {
          for (let i = 0; i < 3; i++)
            solid(
              x,
              z,
              0.29 + i * 0.24 * h,
              0.63 * h,
              0.43 - i * 0.076,
              0,
              [0x075945, 0x109660, 0x50c779][i],
            );
        } else {
          const y = kind === "shrub" ? 0.16 : 0.42;
          crown(x, z, y, 0.44 * h, kind === "biomass" ? 0xb4de43 : 0x239658);
          if (kind === "orchard") crown(x, z + 0.4, y + 0.26, 0.115, 0xff753b);
        }
      }
      break;
    case "fields":
    case "delta":
    case "river":
    case "lake":
      if (kind === "lake") {
        solid(-0.54, 0.18, 0.1, 0.28, 0.37, 0.14, grass);
        solid(0.56, 0.2, 0.1, 0.32, 0.32, 0.12, 0x3c955f);
        box(0, -0.26, 0.1, 0.72, 0.06, 0.02, white);
        box(0.15, -0.42, 0.1, 0.38, 0.05, 0.02, white);
      } else if (kind === "river") {
        // Two continuous banks separated by a meandering channel.
        for (const side of [-1, 1]) {
          for (let i = 0; i < 12; i++) {
            const bank = (k: number, outer: boolean, y: number): Point => {
              const z = (k - 6) * 0.135;
              return [
                outer
                  ? side * Math.sqrt(0.87 - z * z)
                  : 0.22 * Math.sin(z * 5) + side * 0.14,
                y,
                z,
              ];
            };
            face(
              grass,
              bank(i, true, 0.2),
              bank(i, false, 0.2),
              bank(i + 1, false, 0.2),
              bank(i + 1, true, 0.2),
            );
            face(
              0xb68a51,
              bank(i, false, 0.2),
              bank(i, false, 0.09),
              bank(i + 1, false, 0.09),
              bank(i + 1, false, 0.2),
            );
          }
        }
        solid(-0.53, 0.1, 0.2, 0.55, 0.21, 0, 0x086447);
        solid(0.48, -0.3, 0.2, 0.43, 0.18, 0, 0x187946);
      } else {
        for (let i = 0; i < 5; i++) {
          const z = (i - 2) * 0.29,
            gap =
              kind === "fields"
                ? 0.02
                : kind === "delta"
                  ? 0.12 + i * 0.062
                  : 0.15;

          for (const side of [-1, 1])
            box(
              (side * (0.68 + gap)) / 2,
              z,
              0.09,
              0.68 - gap,
              0.275,
              0.09,
              i % 2 ? sand : grass,
            );
        }
      }
      break;
    case "plateau":
      solid(0, 0, 0.09, 0.35, 0.87, 0.78, 0xa85a38, 7);
      solid(0, 0, 0.44, 0.1, 0.78, 0.75, sand, 7);
      solid(0, 0, 0.54, 0.31, 0.75, 0.62, 0xce8154, 7);
      solid(0, 0, 0.85, 0.06, 0.62, 0.62, grass, 7);
      break;
    case "crystal":
    case "copper":
    case "ore":
    case "sulfur": {
      const tint =
        kind === "copper"
          ? 0xf08046
          : kind === "ore"
            ? 0x607b97
            : kind === "sulfur"
              ? 0xffda26
              : 0x73cdff;
      for (const [x, z, h] of [
        [-0.51, 0.08, 0.61],
        [0.46, 0.15, 0.83],
        [0, -0.25, 1.17],
      ]) {
        solid(x, z, 0.09, h, 0.32, 0.28, tint, 5);
        solid(
          x,
          z,
          h + 0.09,
          0.32,
          0.28,
          0,
          kind === "ore" ? 0xb5c7db : tint,
          5,
        );
      }
      break;
    }
    case "dam":
      for (let i = -2; i <= 2; i++)
        box(i * 0.31, 0.06 * i * i, 0.09, 0.31, 0.35, 0.72, 0xb6ccd9);
      for (let i = -1; i <= 1; i++)
        box(i * 0.31, 0.19, 0.09, 0.16, 0.23, 0.58, 0xe5fbff);
      break;
    case "wind":
      solid(0, 0, 0.09, 0.95, 0.13, 0.07, white);
      for (let i = 0; i < 3; i++) {
        const a = (tau * i) / 3;
        const blade = (r: number, d: number): Point => [
          r * Math.sin(a) + d * Math.cos(a),
          1.04 + r * Math.cos(a) - d * Math.sin(a),
          -0.1,
        ];
        face(
          white,
          blade(0, 0),
          blade(0.25, 0.1),
          blade(0.72, 0),
          blade(0.28, -0.06),
        );
      }
      crown(0, 0.16, 0.96, 0.1, 0xf76c38);
      break;
    case "solar":
      box(0, 0, 0.09, 0.16, 0.15, 0.51, 0x455264);
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const panel = (x: number, z: number): Point => [
            x,
            0.62 - z * 0.47,
            z,
          ];
          const x = i * 0.47,
            z = j * 0.37;
          face(
            (i + j) % 2 ? 0x186aca : 0x113897,
            panel(x - 0.22, z - 0.17),
            panel(x + 0.22, z - 0.17),
            panel(x + 0.22, z + 0.17),
            panel(x - 0.22, z + 0.17),
          );
        }
      break;
    case "pipeline":
      for (let i = -1; i <= 1; i++)
        box(i * 0.45, 0, 0.1, 0.12, 0.55, 0.35, 0x7b8392);
      box(0, 0, 0.45, 1.74, 0.36, 0.32, 0xf8ae34);
      break;
    case "nuclear":
    case "thermal":
      for (const x of [-0.4, 0.4]) {
        solid(x, 0, 0.09, 0.75, 0.44, 0.24, 0xbdcedc);
        solid(x, 0, 0.84, 0.36, 0.24, 0.31, white);
        solid(x, 0, 1.2, 0.01, 0.24, 0.24, 0x49596c);
        if (kind === "thermal") crown(x, 0.05, 1.3, 0.17, 0xc4f2ff);
      }
      break;
    case "plant":
    case "barn":
    case "greenhouse":
      box(
        0,
        0,
        0.09,
        1.23,
        0.9,
        0.57,
        kind === "greenhouse" ? 0x7de6d3 : 0xe88b53,
      );
      box(0, 0.46, 0.09, 0.35, 0.04, 0.45, 0x563c35);
      if (kind === "plant") {
        for (const x of [-0.32, 0.32]) {
          solid(x, 0.13, 0.66, 0.61, 0.14, 0.1, white);
          solid(x, 0.13, 1.27, 0.19, 0.1, 0.1, 0xe44434);
        }
      } else {
        for (const side of [-1, 1]) {
          const x = side * 0.615;
          face(
            kind === "barn" ? 0xe88b53 : 0x7de6d3,
            [x, 0.65, -0.45],
            [x, 0.65, 0.45],
            [x, 1, 0],
          );
        }
        for (const side of [-1, 1])
          face(
            kind === "barn" ? 0xb93225 : white,
            [-0.7, 0.65, side * 0.55],
            [0.7, 0.65, side * 0.55],
            [0.7, 1, 0],
            [-0.7, 1, 0],
          );
      }
      break;
    case "leaf":
      solid(0, 0, 0, 1.38, 0.06, 0.025, 0x537932, 6);
      for (let i = 0; i < 10; i++) {
        const a = i * 2.4,
          h = 0.24 + i * 0.105,
          len = 0.85 - i * 0.047;
        const leaf = (r: number, w: number, y: number): Point => [
          r * Math.cos(a) - w * Math.sin(a),
          h + y,
          r * Math.sin(a) + w * Math.cos(a),
        ];
        const tip = leaf(len, 0, 0.28);
        for (const side of [-1, 1]) {
          const edge = leaf(len * 0.54, side * len * 0.32, 0.09);
          face(
            side === 1 ? 0xb6d443 : 0x659937,
            leaf(0, 0, 0),
            edge,
            leaf(len * 0.5, 0, 0.23),
          );
          face(
            side === 1 ? 0x94ba35 : 0x447e2a,
            tip,
            edge,
            leaf(len * 0.5, 0, 0.23),
          );
        }
      }
      break;
    case "poppy":
      for (const x of [-0.44, 0, 0.44]) {
        const h = x === 0 ? 1.25 : 0.76;
        solid(x, 0, 0, h, 0.035, 0.024, 0x407937, 5);
        for (let i = 0; i < 6; i++)
          crown(
            x + 0.16 * Math.cos((i * tau) / 6),
            0.16 * Math.sin((i * tau) / 6),
            h,
            0.16,
            i % 2 ? 0xe63d59 : 0xff7485,
          );
        crown(x, 0, h + 0.1, 0.12, 0x342038);
      }
      break;
    default:
      for (const x of [-0.45, 0, 0.45]) {
        const y = x === 0 ? 1.08 : 0.77;
        solid(x, 0, 0.09, y, 0.045, 0.036, 0x215d30, 5);
        for (const side of [-1, 1])
          face(
            0x349b45,
            [x, 0.32, 0],
            [x + side * 0.32, 0.67, 0],
            [x, 0.54, 0.21],
          );
        const tint =
          kind === "cotton" ? white : kind === "crop" ? 0x61c745 : 0xffbb18;
        crown(x, 0, y, kind === "grain" ? 0.16 : 0.24, tint);
        if (kind === "sunflower") crown(x, 0.19, y + 0.065, 0.13, 0x743710);
        if (kind === "grain") crown(x, 0, y + 0.2, 0.12, tint);
      }
  }
  meshes.set(kind, faces);
  return faces;
}

// Orthographic projection with a local depth buffer so intersecting branches,
// roofs and terrain faces remain visible from the correct side.
function raster(kind: Kind, yaw: number, pitch: number, size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const depth = new Float32Array(size * size).fill(Infinity);
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const scale = size * 0.407;
  function project([x, y, z]: Point): Point {
    const dx = x * cos - z * sin,
      dz = x * sin + z * cos;
    return [
      size * 0.5 + scale * dx,
      size * 0.5 + scale * ((0.59 - y) * cp + dz * sp),
      -(y * sp + dz * cp),
    ];
  }
  for (const face of geometry(kind)) {
    const points = face.points.map(project);
    const [x, y, z] = points[0];
    for (let i = 2; i < points.length; i++) {
      const [x1, y1, z1] = points[i - 1],
        [x2, y2, z2] = points[i];
      const ax = x1 - x,
        ay = y1 - y,
        az = z1 - z,
        bx = x2 - x,
        by = y2 - y,
        bz = z2 - z;
      const det = ax * by - ay * bx;
      if (Math.abs(det) < 0.001) continue;
      const nx = ((ay * bz - az * by) * scale) / det,
        ny = ((az * bx - ax * bz) * scale) / det;
      const light =
        0.76 + (0.38 * (-nx * 0.48 - ny * 0.7 + 0.52)) / Math.hypot(nx, ny, 1);
      const xMax = Math.min(size - 1, Math.floor(Math.max(x, x1, x2))),
        yMax = Math.min(size - 1, Math.floor(Math.max(y, y1, y2)));
      for (let v = Math.max(0, Math.ceil(Math.min(y, y1, y2))); v <= yMax; v++)
        for (
          let u = Math.max(0, Math.ceil(Math.min(x, x1, x2)));
          u <= xMax;
          u++
        ) {
          const s = ((u - x) * by - (v - y) * bx) / det,
            t = (ax * (v - y) - ay * (u - x)) / det;
          if (s < -0.0001 || t < -0.0001 || s + t > 1.0001) continue;
          const d = z + s * az + t * bz,
            index = v * size + u;
          if (d >= depth[index]) continue;
          depth[index] = d;
          const offset = index * 4;
          img.data[offset] = (face.color >> 16) * light;
          img.data[offset + 1] = ((face.color >> 8) & 255) * light;
          img.data[offset + 2] = (face.color & 255) * light;
          img.data[offset + 3] = 255;
        }
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// Share the same mesh between the detailed study card and small map markers.
const cache = new Map<string, HTMLCanvasElement>();
export function modelImage(
  kind: Kind,
  yaw: number,
  pitch: number,
  detail = false,
) {
  if (detail) return raster(kind, yaw, pitch, 360);
  const angle = ((Math.round((yaw * 32) / tau) % 32) + 32) % 32;
  const tilt = Math.round(pitch * 6);
  const key = [kind, angle, tilt].join("/");
  let image = cache.get(key);
  if (!image) {
    image = raster(kind, (angle * tau) / 32, tilt / 6, 80);
    if (cache.size >= 128) cache.delete(cache.keys().next().value!);
    cache.set(key, image);
  }
  return image;
}
