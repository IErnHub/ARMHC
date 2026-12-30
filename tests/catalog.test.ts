import { relatedCenters } from "../src/lib/geo/centers";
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
  isPointInPolygon,
  resolveTarget,
  zoomAt,
  fitCamera,
  regionCamera,
  projectGeo,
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
test("Kuşbakışı harita yedi bölgenin merkezlerini farklı ekranlarda ortalar", () => {
  for (const [w, h] of [
    [300, 238],
    [750, 400],
    [1300, 600],
  ]) {
    for (const { id } of TURKEY_GEO.regions) {
      const camera = fitCamera(regionCamera(TURKEY_GEO, id), TURKEY_GEO, w, h);
      const r = TURKEY_GEO.regions.find((r) => r.id === id)!;
      const pt = projectGeo(r.labelLon, r.labelLat, w, h, camera);
      assert(Math.hypot(pt.sx - w / 2, pt.sy - h / 2) < 0.01, id);
    }
  }
});

test("Kuşbakışında kuzey yukarıda kalır, kaydırma ve zoom doğrusal çalışır", () => {
  const base = regionCamera(TURKEY_GEO, "default");
  const point = (lon: number, lat: number, camera = base) =>
    projectGeo(lon, lat, 1000, 500, fitCamera(camera, TURKEY_GEO, 1000, 500));
  const a = point(32, 37);
  const b = point(32, 41);
  assert.equal(a.sx, b.sx);
  assert(b.sy < a.sy);
  const moved = point(32, 37, { ...base, panX: 72, panY: -35 });
  assert(Math.abs(moved.sx - a.sx - 72) < 0.01);
  assert(Math.abs(moved.sy - a.sy + 35) < 0.01);
  const zoomed = { ...base, zoom: base.zoom * 2 };
  const gap = point(32, 37, zoomed).sy - point(32, 41, zoomed).sy;
  assert(Math.abs(gap - 2 * (a.sy - b.sy)) < 0.01);
});

test("Aynı koordinattaki hedefler ve iki parmak odağı", () => {
  const items = getTopicData("ekonomi").items;
  const wheat = items.find((i) => i.id === "bugday")!,
    cattle = items.find((i) => i.id === "sigir_manda")!;
  assert.equal(resolveTarget(cattle, wheat), wheat);
  assert.equal(resolveTarget(wheat, cattle), cattle);
  assert.equal(resolveTarget(items[0], wheat), null);
  const cam = regionCamera(TURKEY_GEO, "default");
  cam.panX = 35;
  cam.panY = -12;
  zoomAt(cam, 2, -60, 15);
  assert.equal(cam.panX + (-60 - 35) * 2, -60);
  assert.equal(cam.panY + (15 + 12) * 2, 15);
});

test("2025 il ve bölge liderleri ölçüte göre ayrılır", () => {
  const items = getTopicData("ekonomi").items;
  const rows = items.flatMap((i) => i.leaders ?? []);
  assert.equal(items.filter((i) => i.leaders).length, 50);
  assert.equal(rows.length, 51);
  assert.equal(rows.filter((r) => r.region).length, 39);
  for (const r of rows) {
    assert.equal(r.year, 2025);
    assert.ok(r.lon >= 26 && r.lon <= 45 && r.lat >= 36 && r.lat <= 42);
    assert.equal(new URL(r.source).protocol, "https:");
    assert.equal(Boolean(r.method && r.regionalValue), Boolean(r.region));
  }
  const find = (metric: string) => rows.find((r) => r.metric === metric);
  assert.equal(find("Manda")?.city, "Samsun");
  assert.equal(find("Toplam büyükbaş")?.city, "Konya");
  assert.equal(find("Keçi toplamı")?.city, "Mersin");
  assert.equal(find("Keçi toplamı")?.region, "Güneydoğu Anadolu");
  assert.equal(find("Arı kolonisi")?.city, "Muğla");
  assert.equal(find("Bal")?.city, "Ordu");
});

test("Demir okları diğer yatakları gösterir ve fabrikalara gitmez", () => {
  const items = getTopicData("madenler").items;
  for (const item of items.filter((i) => i.category === "Demir")) {
    const links = relatedCenters("madenler", item, items);
    assert.ok(links.some((c) => c.name === "Bingöl"));
    assert.ok(
      links.every(
        (c) =>
          c.itemId !== item.id &&
          !c.facility &&
          !/Karabük|İskenderun/.test(c.name),
      ),
    );
    if (item.id === "demir_divrigi")
      assert.ok(links.some((c) => c.name === "Malatya"));
  }
});

test("Ekonomi kartında her ölçüt kendi ilinde ve ayrı aranabilir", () => {
  const items = getTopicData("ekonomi").items;
  for (const item of items)
    for (const row of item.leaders ?? []) {
      assert.equal(item.lon, row.lon, item.name);
      assert.equal(item.lat, row.lat, item.name);
    }
  for (const [name, city] of [
    ["Anason", "Konya"],
    ["Aspir", "Kayseri"],
    ["Manda", "Samsun"],
    ["Patates", "Kayseri"],
  ]) {
    const result = items.find((i) => i.name === name);
    assert.equal(result?.locationText, city);
  }
});

test("Dokuz haritada kimlikler benzersiz, soru hedefleri geçerli ve tekil yerler bağımsız", () => {
  for (const t of getAllTopicsData()) {
    const ids = new Set(t.items.map((i) => i.id));
    assert.equal(ids.size, t.items.length);
    for (const q of t.quizzes) assert.ok(ids.has(q.itemId), q.itemId);
  }
  for (const [slug, a, b] of [
    ["daglar", "Karadağ", "Karacadağ (Konya)"],
    ["goller", "Mogan Gölü", "Eymir Gölü"],
    ["akarsular", "Dalaman Çayı", "Eşen Çayı"],
    ["ovalar", "Harran (Altınbaşak) Ovası", "Suruç Ovası"],
  ] as const) {
    const items = getTopicData(slug).items;
    const pair = items.filter((i) => i.name === a || i.name === b);
    assert.equal(pair.length, 2);
    assert.notEqual(pair[0].lon, pair[1].lon);
  }
});

test("İki haritada madenler aynı illeri gösterir ve tekrar okları yoktur", () => {
  const mines = getTopicData("madenler").items;
  const economy = getTopicData("ekonomi").items;
  for (const m of mines) {
    const names = relatedCenters("madenler", m, mines).map((v) => v.name);
    assert.equal(new Set(names).size, names.length);
    assert.ok(!names.includes(m.locationText.split(" (")[0]));
    if (["Oltu Taşı", "Lületaşı", "Trona"].includes(m.category))
      assert.deepEqual(names, []);
  }
  for (const name of [
    "Bor",
    "Demir",
    "Krom",
    "Mermer",
    "Bakır",
    "Fosfat",
    "Boksit",
  ]) {
    const e = economy.find((i) => i.name === name)!;
    const m = mines.find((i) => i.category === name)!;
    const sites = relatedCenters("ekonomi", e, economy)
      .map((v) => v.name)
      .sort();
    assert.deepEqual(
      sites,
      relatedCenters("madenler", m, mines)
        .map((v) => v.name)
        .sort(),
    );
    if (name === "Krom")
      assert.ok(sites.includes("Muğla") && !sites.includes("Antalya"));
    if (name === "Bor") assert.ok(sites.includes("Bursa"));
  }
});

test("İncele notları dolu, kümes ve bakır açıklamaları nedenleri içeriyor", () => {
  for (const topic of getAllTopicsData()) {
    for (const item of topic.items) assert.ok(item.kpssNote?.trim(), item.id);
  }
  const economy = getTopicData("ekonomi");
  const poultry = economy.items.find(i => i.name === "Et tavuğu")!;
  const quiz = economy.quizzes.find(q => q.itemId === poultry.id)!;
  for (const text of [poultry.kpssNote!, quiz.explanation]) {
    assert.match(text, /Marmara/);
    assert.match(text, /pazar/);
    assert.match(text, /yem/i);
  }
  const copper = getTopicData("madenler").items.find(i => i.id === "bakir_murgul")!;
  assert.match(copper.kpssNote!, /Murgul.*Hopa.*Samsun/);
});

test("Referans göllerin kıyıları kapalıdır ve etiketler su üzerinde başlar", () => {
  for (const lake of TURKEY_GEO.lakes) {
    assert.ok(lake.pts.length >= 40, lake.name);
    assert.deepEqual(lake.pts[0], lake.pts.at(-1));
    assert.ok(isPointInPolygon(...lake.labelPoint, lake.pts), lake.name);
  }
});
