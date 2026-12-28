// node scripts/terrain.mjs <folder containing ne.json and Terrarium z7 x-y.png tiles>
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
const folder = process.argv[2];
const countries = JSON.parse(await readFile(join(folder, "ne.json"), "utf8"));
const polygons = countries.features.find((f) => f.properties.ADM0_A3 === "TUR")
  .geometry.coordinates;
const tiles = new Map();
for (let x = 73; x <= 79; x++)
  for (let y = 47; y <= 50; y++) {
    const raw = await sharp(join(folder, x + "-" + y + ".png"))
      .removeAlpha()
      .raw()
      .toBuffer();
    if (raw.length !== 256 * 256 * 3) throw Error("Invalid tile");
    tiles.set(x * 128 + y, raw);
  }
// 0 = outside Türkiye. Other values are positive offsets in 20 m steps.
const data = Buffer.alloc(1024 * 384);
for (let row = 0; row < 384; row++) {
  const lat = 43 - row / 50;
  const v = Math.floor(
    16384 * (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI),
  );
  for (const [ring] of polygons) {
    const cuts = [];
    for (let i = 1; i < ring.length; i++) {
      const [a, b] = ring[i - 1],
        [c, d] = ring[i];
      if (b > lat !== d > lat) cuts.push(a + ((lat - b) * (c - a)) / (d - b));
    }
    cuts.sort((a, b) => a - b);
    for (let i = 0; i < cuts.length; i += 2) {
      for (
        let col = Math.ceil((cuts[i] - 25) * 50);
        col < (cuts[i + 1] - 25) * 50;
        col++
      ) {
        const u = Math.floor(((205 + col / 50) / 360) * 32768);
        const tile = tiles.get((u >> 8) * 128 + (v >> 8));
        const index = ((v % 256) * 256 + (u % 256)) * 3;
        const height = tile.readUInt16BE(index) - 32768;
        data[row * 1024 + col] =
          1 + Math.min(254, Math.max(0, Math.round(height / 20)));
      }
    }
  }
}
await writeFile("public/turkiye-dem.bin", data);
console.log(data.filter(Boolean).length, "land samples");
