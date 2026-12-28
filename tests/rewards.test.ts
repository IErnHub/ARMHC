import { activityWindow, profileStats } from "../src/lib/profile-stats";
import { getAllTopicsData } from "../src/lib/geo/topics-loader";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { issueRound, verifyRound } from "../src/lib/blind-round";
import {
  nextStudyDay,
  visibleStreak,
  activeWindow,
} from "../src/lib/study-calendar";
import {
  badgeProgress,
  evaluateUnlockedBadgeCodes,
} from "../src/lib/gamification";
import { persistStudy } from "../src/lib/study-ledger";
import { prisma } from "../src/lib/prisma";

test("Dilsiz harita turu oyuncu, konu ve hedefe bağlı", () => {
  const key = randomUUID();
  const token = issueRound(key, "a", "daglar", "1");
  assert.ok(verifyRound(key, "a", "daglar", "1", token));
  assert.equal(verifyRound(key, "b", "daglar", "1", token), null);
  assert.equal(verifyRound(key, "a", "goller", "1", token), null);
  assert.equal(verifyRound(key, "a", "daglar", "2", token), null);
});

test("UTC gün geçişi, kesinti ve ilk etkinlik", () => {
  const today = new Date("2026-01-01T00:00:00Z");
  const yesterday = new Date(+today - 1);
  assert.deepEqual(nextStudyDay(undefined, 1, today), {
    days: 1,
    continues: false,
  });
  assert.deepEqual(nextStudyDay(today, 3, today), {
    days: 3,
    continues: false,
  });
  assert.deepEqual(nextStudyDay(yesterday, 3, today), {
    days: 4,
    continues: true,
  });
  const old = new Date(+today - 86400001);
  assert.equal(visibleStreak(old, 3, today), 0);
  assert.equal(nextStudyDay(old, 3, today).days, 1);
  assert.deepEqual(activeWindow(today), {
    isActive: true,
    startsAt: { lte: today },
    endsAt: { gt: today },
  });
});

test("Beş varsayılan rozet ve geçersiz ölçüt", () => {
  const stats = {
    totalActions: 5,
    blindCorrectCount: 5,
    econQuizCorrectCount: 5,
    discoveredRegionsCount: 7,
    streakDays: 7,
  };
  assert.equal(
    badgeProgress(stats, { ruleType: "MANUAL", threshold: 1 }),
    null,
  );
  assert.equal(
    badgeProgress(stats, { ruleType: "TOTAL_ACTIONS", threshold: 3 })?.value,
    3,
  );
  assert.equal(
    badgeProgress(stats, { ruleType: "STREAK_DAYS", threshold: 10 })?.value,
    7,
  );
  assert.equal(evaluateUnlockedBadgeCodes(stats).length, 5);
  assert.deepEqual(
    evaluateUnlockedBadgeCodes(stats, [
      { code: "x", ruleType: "unknown", threshold: 1 },
    ]),
    [],
  );
});

test(
  "PostgreSQL eşzamanlı ödüller, görev, rozet, geri alma",
  { skip: !process.env.ARMHC_TEST_DB },
  async (t) => {
    const url = new URL(process.env.ARMHC_TEST_DB!);
    assert.equal(url.hostname, "127.0.0.1");
    assert.equal(url.username, "armhc");
    assert.equal(process.env.DATABASE_URL, url.href);
    const id = randomUUID();
    const topicSlug = "test-" + id;
    t.after(async () => {
      await prisma.user.deleteMany({ where: { id } });
      await prisma.challenge.deleteMany({ where: { topicSlug } });
      await prisma.badge.deleteMany({ where: { code: id } });
      await prisma.$disconnect();
    });
    await prisma.user.create({
      data: {
        id,
        email: id + "@example.invalid",
        name: id,
        passwordHash: "unused",
      },
    });
    const now = Date.now();
    const challenge = {
      topicSlug,
      title: "Test",
      description: "Test",
      targetCount: 1,
      xpReward: 80,
      endsAt: new Date(now + 600000),
    };
    await prisma.challenge.createMany({
      data: [
        challenge,
        { ...challenge, endsAt: new Date(now - 1000) },
        { ...challenge, startsAt: new Date(now + 300000) },
      ],
    });
    await prisma.badge.create({
      data: {
        code: id,
        ruleType: "TOTAL_ACTIONS",
        threshold: 2,
        icon: "X",
        name: "Test",
        description: "Test",
      },
    });
    const currentStats = {
      totalXp: 999,
      totalActions: 999,
      blindCorrectCount: 0,
      econQuizCorrectCount: 0,
      discoveredRegions: [],
      unlockedBadgeCodes: [],
      streakDays: 1,
    };
    const action = (
      item: string,
      actionType:
        "EXPLORE_ITEM" | "QUIZ_CORRECT" | "BLIND_MAP_CORRECT" = "EXPLORE_ITEM",
      round: string | null = null,
    ) =>
      persistStudy(
        id,
        { topicSlug, currentStats, actionType },
        item,
        null,
        round,
      );
    const first = await Promise.all([action("1"), action("1")]);
    assert.deepEqual(
      first.map((x) => x.earnedXp).sort((a, b) => a - b),
      [0, 85],
    );
    assert.equal(
      await prisma.userChallenge.count({ where: { userId: id } }),
      1,
    );
    const second = await action("q", "QUIZ_CORRECT");
    assert.equal(second.earnedXp, 15);
    assert.ok(second.newlyUnlockedBadges.some((b) => b.code === id));
    const retry = await action("q", "QUIZ_CORRECT");
    assert.equal(retry.isCorrect, true);
    assert.equal(retry.earnedXp, 0);
    await action("2", "BLIND_MAP_CORRECT", id);
    await assert.rejects(action("2", "BLIND_MAP_CORRECT", id), /daha önce/);
    assert.equal(
      (
        await prisma.activityLog.aggregate({
          where: { userId: id },
          _sum: { xpEarned: true },
        })
      )._sum.xpEarned,
      120,
    );
    assert.equal(
      (await prisma.userChallenge.findFirstOrThrow({ where: { userId: id } }))
        .progress,
      1,
    );
    const { standings } = await import("../src/lib/leaderboard");
    for (const range of ["weekly", "all"] as const) {
      const { rows, mine } = await standings(range, id);
      assert.equal(mine?.xp, 120);
      assert.equal(mine?.me, true);
      assert.equal(
        rows.find((row: { name: string }) => row.name === id)?.xp,
        120,
      );
    }
    await prisma.activityLog.updateMany({
      where: { userId: id },
      data: { createdAt: new Date(Date.now() - 86400000) },
    });
    assert.equal((await action("1")).earnedXp, 30);
    await prisma.user.update({ where: { id }, data: { totalXp: 2147483647 } });
    await assert.rejects(action("overflow"), /out of range|overflow/i);
    assert.equal(
      await prisma.activityLog.count({
        where: { userId: id, itemId: "overflow" },
      }),
      0,
    );
  },
);

test("Profil yıl geçişinde UTC günlerini doldurur ve tekrarları tek sayar", () => {
  const now = new Date("2027-01-01T02:30:00+03:00");
  assert.equal(activityWindow(now).toISOString(), "2026-12-04T00:00:00.000Z");
  const topics = getAllTopicsData();
  const { slug, items, quizzes } = topics[0];
  const item = {
    topicSlug: slug,
    itemId: items[0].id,
    actionType: "EXPLORE_ITEM",
  };
  const quiz = {
    topicSlug: slug,
    itemId: quizzes[0].id,
    actionType: "QUIZ_CORRECT",
  };
  const { days, progress } = profileStats(
    now,
    [{ day: "2026-12-31", xp: 20, count: 2 }],
    [item, item, quiz, quiz, { ...quiz, itemId: null }],
    topics,
  );
  assert.equal(days.length, 28);
  assert.equal(days[26].xp, 0);
  assert.equal(days[27].xp, 20);
  assert.equal(progress[0].correct, 1);
  assert.equal(progress[0].discovered, 1);
  assert.equal(progress[1].correct, 0);
});
