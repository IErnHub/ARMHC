import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getAllTopicsData,
  getTopicData,
  TURKEY_GEO,
} from "../src/lib/geo/topics-loader";
import { matchesItem, itemSymbol, waterOf } from "../src/lib/geo/catalog";
import { modelKind } from "../src/lib/geo/models";
import {
  fitCamera,
  regionCamera,
  lonLatToWorld,
  project3D,
} from "../src/lib/geo/map-engine";

test("Her konu ve kategoride Tümü ile tam listeye dönülür", () => {
  for (const { items } of getAllTopicsData()) {
    assert(items.length > 0);
    for (const category of new Set(["ALL", ...items.map((i) => i.category)])) {
      const actual = items.filter((it) =>
        matchesItem(it, "", category, "ALL", "ALL"),
      );
      assert.deepEqual(
        actual,
        category === "ALL"
          ? items
          : items.filter((i) => i.category === category),
      );
    }
    for (const it of items)
      assert(matchesItem(it, it.name, "ALL", "ALL", "ALL"));
  }
});
test("Göl filtreleri birlikte çalışır, akarsu adı boşluk ve Türkçe karakter farkını tolere eder", () => {
  const lakes = getTopicData("goller").items;
  const hits = lakes.filter((i) =>
    matchesItem(i, "", "Tektonik", "ALL", "Tuzlu"),
  );
  assert(hits.some((i) => i.name === "Tuz Gölü"));
  assert(
    hits.every((i) => i.category === "Tektonik" && waterOf(i) === "Tuzlu"),
  );
  for (const q of ["kizil irmak", "yesil irmak"])
    assert(
      getTopicData("akarsular").items.some((i) =>
        matchesItem(i, q, "Karadeniz Havzası", "ALL", "ALL"),
      ),
    );
});
test("Tütün ve haşhaş ayrı simge ve model kullanır", () => {
  const [leaf, flower] = ["tutun", "hashas"].map((id) =>
    getTopicData("ekonomi").items.find((i) => i.id === id)!,
  );
  assert.notEqual(itemSymbol(leaf), itemSymbol(flower));
  assert.notEqual(modelKind("ekonomi", leaf), modelKind("ekonomi", flower));
});
test("Kamera Akdeniz ve Karadeniz merkezlerini farklı ekranlarda ortalar", () => {
  for (const [w, h] of [
    [300, 238],
    [750, 400],
    [1300, 600],
  ]) {
    for (const [preset, id] of [
      ["akdenizIc", "Akdeniz"],
      ["karadeniz", "Karadeniz"],
      ...TURKEY_GEO.regions.map((r) => [r.id, r.id]),
    ]) {
      const camera = fitCamera(
        regionCamera(TURKEY_GEO, preset, 1.5),
        TURKEY_GEO,
        w,
        h,
      );
      const r = TURKEY_GEO.regions.find((r) => r.id === id)!;
      const { x, y, z } = lonLatToWorld(
        r.labelLon,
        r.labelLat,
        r.elev,
        camera.elevExaggeration,
      );
      const pt = project3D(x, y, z, w, h, camera);
      assert(Math.hypot(pt.sx - w / 2, pt.sy - h / 2) < 0.01, id);
    }
  }
});
