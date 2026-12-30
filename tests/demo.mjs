import { chromium } from "playwright-core";
import { PrismaClient } from "@prisma/client";
import { createServer } from "node:net";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";

const database = process.env.ARMHC_TEST_DB;
assert(
  database && new URL(database).hostname === "127.0.0.1",
  "Only a dedicated local test database is allowed",
);
process.env.DATABASE_URL = database;
const db = new PrismaClient(),
  tag = randomUUID().slice(0, 8),
  email = tag + "@example.invalid",
  code = "TEST_" + tag.toUpperCase(),
  title = "Deneme " + tag;
const probe = createServer();
probe.listen(0, "127.0.0.1");
await once(probe, "listening");
const port = String(probe.address().port);
const url = "http://127.0.0.1:" + port;
probe.close();
let b, server;
try {
  assert.equal(await db.user.count(), 0, "Use an empty migrated test DB");
  assert.equal(await db.challenge.count(), 0);
  assert.equal(await db.badge.count(), 0);
  server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port],
    {
      stdio: ["ignore", "pipe", "inherit"],
      windowsHide: true,
      env: {
        ...process.env,
        AUTH_SECRET: randomUUID(),
        AUTH_URL: url,
        NEXTAUTH_URL: url,
      },
    },
  );
  b = await chromium.launch({ channel: "msedge" });
  const p = await b.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  p.setDefaultTimeout(9000);
  for (let i = 0; i < 40; i++) {
    assert.equal(server.exitCode, null);
    try {
      await fetch(url);
      break;
    } catch {
      await p.waitForTimeout(250);
    }
  }
  const go = (path) => p.goto(url + path),
    button = (name) => p.getByRole("button", { name, exact: true }),
    field = (name) => p.locator('[name="' + name + '"]:visible').first();
  await go("/kayit");
  await p.locator("input[type=text]").fill("Deniz");
  await p.locator("input[type=email]").fill(email);
  await p.locator("input[type=password]").fill(randomUUID());
  await p.locator("button[type=submit]").click();
  await p.waitForURL("**/profil");
  const user = () => db.user.findUniqueOrThrow({ where: { email } });
  assert.equal((await user()).role, "PLAYER");
  const denied = async () => {
    await go("/yonetici");
    await p
      .getByRole("link", { name: "Yönetici Hesabıyla Giriş Yap" })
      .waitFor();
    assert.equal(await p.locator("[name=code]").count(), 0);
  };
  const role = (role) => db.user.update({ where: { email }, data: { role } });
  await denied();
  await role("ADMIN");
  await go("/yonetici");
  await field("code").waitFor();
  console.log("registration and promotion ok");
  async function save(form, fields) {
    for (const [name, value] of Object.entries(fields))
      await form.locator('[name="' + name + '"]').fill(value);
    const response = p.waitForResponse(
      (r) => r.request().method() === "POST" && r.url().includes("/yonetici"),
    );
    await form.locator("button[type=submit]").click();
    assert((await response).ok());
    await p.waitForTimeout(350);
  }
  await save(p.locator("form:visible:has([name=code])"), {
    code,
    name: "Gezgin",
    description: "Keşif rozeti",
    threshold: "2",
  });
  await save(p.locator("form:visible:has([name=title])").first(), {
    title,
    description: "Deneme görevi",
    targetCount: "1",
    xpReward: "30",
  });
  for (const [idx, fields] of [
    [0, { threshold: "1" }],
    [1, { xpReward: "45" }],
  ]) {
    const detail = p.locator("details:visible:has(form)").nth(idx);
    await detail.locator("summary").click();
    await save(detail.locator("form"), fields);
  }
  assert.equal(
    (await db.badge.findUniqueOrThrow({ where: { code } })).threshold,
    1,
  );
  assert.equal(
    (await db.challenge.findFirstOrThrow({ where: { title } })).xpReward,
    45,
  );
  await button("Pasif Yap").click();
  await button("Aktif Yap").click();
  await button("Pasif Yap").waitFor();
  console.log("admin create/edit/toggle ok");
  await role("PLAYER");
  await denied();
  console.log("revocation ok");
  await go("/");
  await button("Filtreler").tap();
  await p.getByLabel("Haritada ara").fill("Ayçiçeği");
  const choose = () =>
    p
      .getByRole("button", { name: /Ayçiçeği/ })
      .first()
      .tap();
  await p.route(
    url + "/",
    (route) =>
      route.request().method() === "POST" ? route.abort() : route.continue(),
    { times: 1 },
  );
  await choose();
  await p.getByText("Puan kaydı doğrulanamadı").waitFor();
  assert.equal((await user()).totalXp, 0);
  await button("Filtreler").tap();
  await choose();
  const award = p.locator(".award-toast");
  await award.waitFor();
  assert.match(await award.innerText(), /XP/);
  await p.getByRole("button", { name: "Bildirimi kapat" }).tap();
  await award.waitFor({ state: "hidden" });
  assert.equal((await user()).totalXp, 50);
  await go("/");
  await button("Filtreler").tap();
  await choose();
  await p.waitForTimeout(800);
  assert.equal((await user()).totalXp, 50);
  console.log("reward and repeat ok");
  await button("Filtreler").tap();
  await p.getByLabel("Haritada ara").fill("Ayçiçeği");
  await button("Kapat").tap();
  await button("Dilsiz").tap();
  await p.getByText(/DİLSİZ HARİTA HEDEFİ/).waitFor();
  await p.waitForTimeout(400);
  const canvas = p.locator(".atlas-viewport canvas:visible");
  const point = await canvas.evaluate((c) => {
    const { width: w, height: h } = c,
      data = c.getContext("2d").getImageData(0, 0, w, h).data;
    let x = 0,
      y = 0,
      n = 0;
    for (let i = 0; i < data.length; i += 4)
      if (data[i] === 18 && data[i + 1] === 69 && data[i + 2] === 89) {
        x += (i / 4) % w;
        y += Math.floor(i / 4 / w);
        n++;
      }
    return n ? { x: x / n, y: y / n } : null;
  });
  assert(point);
  // Expose other locations, then tap a marker far from the known target.
  await button("Filtreler").tap();
  await p.getByLabel("Haritada ara").fill("");
  await button("Kapat").tap();
  await p.waitForTimeout(300);
  const wrong = await canvas.evaluate((c, target) => {
    const { width: w, height: h } = c,
      data = c.getContext("2d").getImageData(0, 0, w, h).data;
    for (let i = 0; i < data.length; i += 4) {
      const x = (i / 4) % w,
        y = Math.floor(i / 4 / w);
      if (
        data[i] === 18 &&
        data[i + 1] === 69 &&
        data[i + 2] === 89 &&
        Math.hypot(x - target.x, y - target.y) > 50
      )
        return { x, y };
    }
  }, point);
  assert(wrong);
  const initialMap = await canvas.boundingBox();
  await canvas.tap({ position: wrong });
  await p.getByText("Yanlış Konum").waitFor();
  await p.locator('.atlas-target[data-wrong="true"]').waitFor();
  assert.equal((await canvas.boundingBox()).y, initialMap.y);
  await p.waitForFunction(() => {
    const c = document.querySelector(".atlas-viewport canvas");
    const pixels = c
      .getContext("2d")
      .getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] === 185 && pixels[i + 1] === 28 && pixels[i + 2] === 59)
        return true;
    }
    return false;
  });
  assert.equal((await user()).totalXp, 50);
  await button("Filtreler").tap();
  await p.getByLabel("Haritada ara").fill("Ayçiçeği");
  await button("Kapat").tap();
  await p.waitForTimeout(300);
  await canvas.tap({ position: point });
  await p.getByText(/20 XP Kazanıldı/).waitFor();
  assert.equal((await user()).totalXp, 70);
  for (const range of ["weekly", "all"]) {
    const data = await (
      await p.request.get(url + "/api/leaderboard?range=" + range)
    ).json();
    assert.equal(data.mine.xp, 70);
    assert.equal(data.mine.rank, 1);
  }
  console.log("mobile blind round and rankings ok");
  await p.route("**/api/profile", (route) => route.abort(), { times: 1 });
  await go("/profil");
  await button("Tekrar dene").click();
  await p.getByText("Haftalık XP").filter({ visible: true }).waitFor();
  await p.getByText("Gezgin", { exact: true }).first().waitFor();
  console.log("profile recovery ok");
  await go("/");
  const production = p.locator(".production");
  for (const [query, card, city] of [
    ["keçi", "Keçi", "Mersin"],
    ["manda", "Manda", "Samsun"],
    ["büyükbaş", "Toplam büyükbaş", "Konya"],
    ["anason", "Anason", "Konya"],
    ["aspir", "Aspir", "Kayseri"],
    ["tütün", "Tütün", "Denizli"],
  ]) {
    await button("Filtreler").tap();
    await p.getByLabel("Haritada ara").fill(query);
    await p
      .locator(".catalog-list button:visible")
      .filter({ hasText: card })
      .first()
      .tap();
    await production.getByText(city, { exact: true }).waitFor();
    await p.locator(".atlas-hud").getByText("Tümü", { exact: true }).tap();
    await production.waitFor({ state: "hidden" });
  }
  await button("Dilsiz").tap();
  await production.waitFor({ state: "hidden" });
  console.log("mobile production metrics ok");
  await go("/harita/akarsular");
  await button("Filtreler").tap();
  await p.getByLabel("Haritada ara").fill("Kızılırmak");
  await p.locator(".catalog-list button:visible").first().tap();
  const background = p.locator('.atlas-viewport canvas[aria-hidden="true"]');
  await background.waitFor();
  await p.evaluate(() => {
    for (const c of document.querySelectorAll(".atlas-viewport canvas")) {
      const ctx = c.getContext("2d");
      const clear = ctx.clearRect.bind(ctx);
      c.dataset.frames = "0";
      ctx.clearRect = (...args) => {
        c.dataset.frames = String(Number(c.dataset.frames) + 1);
        clear(...args);
      };
    }
  });
  const draws = () => background.evaluate((c) => Number(c.dataset.frames));
  await button("Yakınlaştır").tap();
  await p.waitForFunction(() => {
    const [base, top] = document.querySelectorAll(".atlas-viewport canvas");
    return +base.dataset.frames > 0 && +top.dataset.frames >= 5;
  });
  const start = await draws();
  const frame = await p
    .locator(".atlas-viewport canvas[aria-label]")
    .evaluate((c) => +c.dataset.frames);
  await p.waitForFunction(
    (n) =>
      +document.querySelector(".atlas-viewport canvas[aria-label]").dataset
        .frames >=
      n + 5,
    frame,
  );
  assert.equal(await draws(), start);
  await button("Dilsiz").tap();
  await background.waitFor({ state: "detached" });
  console.log("river background reuse ok");
  await role("ADMIN");
  await go("/yonetici");
  await button("Sil").first().click();
  await button("Sil").first().waitFor();
  await p.waitForFunction(
    () => document.querySelectorAll("details form").length === 1,
  );
  await button("Sil").click();
  await button("Sil").waitFor({ state: "detached" });
  assert.equal(await db.badge.count(), 0);
  assert.equal(await db.challenge.count(), 0);
  console.log("delete ok");
} finally {
  await b?.close();
  server?.kill();
  if (server) {
    await db.user.deleteMany({ where: { email } });
    await db.challenge.deleteMany({ where: { title } });
    await db.badge.deleteMany({ where: { code } });
  }
  await db.$disconnect();
}
