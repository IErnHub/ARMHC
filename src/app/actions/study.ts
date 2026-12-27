"use server";

import { z } from "zod";
import { auth } from "@/auth";
import {
  ACTION_XP_RULES,
  BADGE_RULES,
  computeLevelProgress,
  evaluateUnlockedBadgeCodes,
  type LevelProgress,
} from "@/lib/gamification";
import { getTopicData, isValidTopicSlug } from "@/lib/geo/topics-loader";
import { prisma } from "@/lib/prisma";

import { randomBytes, randomInt } from "node:crypto";
import { issueRound, verifyRound } from "@/lib/blind-round";

const roundKey = process.env.AUTH_SECRET || randomBytes(32).toString("hex");

export async function startBlindRound(slug: string, visible: string[]) {
  if (!isValidTopicSlug(slug)) throw new Error("Geçersiz konu");
  const ids = new Set(z.array(z.string()).max(200).parse(visible));
  const pool = getTopicData(slug).items.filter(item => ids.has(item.id));
  if (!pool.length) throw new Error("Hedef bulunamadı");
  const itemId = pool[randomInt(pool.length)].id;
  const user = (await auth())?.user?.id ?? "guest";
  return { itemId, round: issueRound(roundKey, user, slug, itemId) };
}

const studyInputSchema = z.object({
  actionType: z.enum([
    "EXPLORE_ITEM",
    "BLIND_MAP_CORRECT",
    "QUIZ_CORRECT",

  ]),
  topicSlug: z.string().min(1),
  round: z.string().max(160).optional(),
  itemId: z.string().optional(),
  quizId: z.string().optional(),
  chosenOptionIndex: z.number().int().min(0).max(10).optional(),
  currentStats: z.object({
    totalXp: z.number().min(0),
    totalActions: z.number().min(0),
    blindCorrectCount: z.number().min(0),
    econQuizCorrectCount: z.number().min(0),
    discoveredRegions: z.array(z.string()),
    streakDays: z.number().min(1),
    unlockedBadgeCodes: z.array(z.string()),
  }),
});

export type StudyActionInput = z.infer<typeof studyInputSchema>;

export interface StudyActionResult {
  accepted: boolean;
  persistedToDb: boolean;
  isCorrect?: boolean;
  explanation?: string;
  earnedXp: number;
  reason: string;
  totalXp: number;
  level: LevelProgress;
  newlyUnlockedBadges: {
    code: string;
    name: string;
    icon: string;
    description: string;
  }[];
  updatedStats: StudyActionInput["currentStats"];
}

function isSameUtcDay(a: Date, b: Date): boolean {
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
}

function isYesterdayUtc(prev: Date, now: Date): boolean {
  const yesterday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1)
  );
  return isSameUtcDay(prev, yesterday);
}

export async function recordStudyAction(
  rawInput: StudyActionInput
): Promise<StudyActionResult> {
  const parsed = studyInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error("Geçersiz etkinlik verisi.");
  }
  const input = parsed.data;

  if (!isValidTopicSlug(input.topicSlug)) {
    throw new Error("Geçersiz coğrafya konusu.");
  }

  const topic = getTopicData(input.topicSlug);
  const stats = {
    totalXp: Math.max(0, Math.floor(input.currentStats.totalXp)),
    totalActions: Math.max(0, Math.floor(input.currentStats.totalActions)),
    blindCorrectCount: Math.max(
      0,
      Math.floor(input.currentStats.blindCorrectCount)
    ),
    econQuizCorrectCount: Math.max(
      0,
      Math.floor(input.currentStats.econQuizCorrectCount)
    ),
    discoveredRegions: [...new Set(input.currentStats.discoveredRegions)],
    streakDays: Math.max(1, Math.floor(input.currentStats.streakDays || 1)),
    unlockedBadgeCodes: [...new Set(input.currentStats.unlockedBadgeCodes)],
  };

  let earnedXp = 0;
  let isCorrect: boolean | undefined;
  let explanation: string | undefined;
  const reason = ACTION_XP_RULES[input.actionType].label;
  let regionName: string | null = null;
  let resolvedItemId = input.itemId ?? null;

  const userId = (await auth())?.user?.id;
  let roundId: string | null = null;
  if (input.actionType === "BLIND_MAP_CORRECT") {
    roundId = verifyRound(roundKey, userId ?? "guest", input.topicSlug, input.itemId ?? "", input.round ?? "");
    if (!roundId) throw new Error("Hedef geçersiz veya süresi dolmuş.");
  }

  if (input.actionType === "QUIZ_CORRECT") {
    const question = topic.quizzes.find((q) => q.id === input.quizId);
    if (!question) {
      throw new Error("Soru bulunamadı.");
    }
    isCorrect = input.chosenOptionIndex === question.answer;
    explanation = question.explanation;
    resolvedItemId = question.itemId;
    if (!isCorrect) {
      return {
        accepted: false,
        persistedToDb: false,
        isCorrect: false,
        explanation,
        earnedXp: 0,
        reason: "Yanlış cevap — puan eklenmedi",
        totalXp: stats.totalXp,
        level: computeLevelProgress(stats.totalXp),
        newlyUnlockedBadges: [],
        updatedStats: stats,
      };
    }
    earnedXp = ACTION_XP_RULES.QUIZ_CORRECT.xp;
    stats.totalActions += 1;
    if (input.topicSlug === "ekonomi") {
      stats.econQuizCorrectCount += 1;
    }
  } else if (
    input.actionType === "BLIND_MAP_CORRECT" ||
    input.actionType === "EXPLORE_ITEM"
  ) {
    const item = topic.items.find((i) => i.id === input.itemId);
    if (!item) {
      throw new Error("Harita öğesi bulunamadı.");
    }
    isCorrect = true;
    earnedXp = ACTION_XP_RULES[input.actionType].xp;
    stats.totalActions += 1;
    if (input.actionType === "BLIND_MAP_CORRECT") {
      stats.blindCorrectCount += 1;
    }
    if (item.region) {
      regionName = item.region.split("(")[0].trim();
      if (regionName && !stats.discoveredRegions.includes(regionName)) {
        stats.discoveredRegions.push(regionName);
      }
    }
  }

  // Persist to PostgreSQL if authenticated and DATABASE_URL is configured


  if (userId && process.env.DATABASE_URL) {
    return prisma.$transaction(async (prisma) => {
      // Serialize awards for this player, including concurrent tabs.
      await prisma.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      const dbUser = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          badges: { include: { badge: true } },
        },
      });

      if (dbUser) {
        const now = new Date();
        if (input.actionType === "EXPLORE_ITEM") {
          const midnight = new Date(now);
          midnight.setUTCHours(0, 0, 0, 0);
          const prior = await prisma.activityLog.findFirst({
            where: { userId, actionType: input.actionType, topicSlug: input.topicSlug,
              itemId: resolvedItemId, createdAt: { gte: midnight } },
            select: { id: true },
          });
          if (prior) {
            return {
              accepted: false, persistedToDb: false, earnedXp: 0,
              reason: "Bu öğe bugün keşfedildi.", totalXp: dbUser.totalXp,
              level: computeLevelProgress(dbUser.totalXp), newlyUnlockedBadges: [],
              updatedStats: { ...stats, totalXp: dbUser.totalXp },
            };
          }
        }
        let nextStreak = dbUser.streakDays;
        let streakBonus = 0;

        if (!isSameUtcDay(dbUser.lastActiveAt, now)) {
          if (isYesterdayUtc(dbUser.lastActiveAt, now)) {
            nextStreak += 1;
            streakBonus = ACTION_XP_RULES.DAILY_STREAK_BONUS.xp;
          } else {
            nextStreak = 1;
          }
        }

        const totalEarnedNow = earnedXp + streakBonus;

        await prisma.activityLog.create({
          data: {
            userId: dbUser.id,
            createdAt: now,
            id: roundId ?? undefined,
            actionType: input.actionType,
            topicSlug: input.topicSlug,
            itemId: resolvedItemId,
            region: regionName,
            xpEarned: totalEarnedNow,
          },
        });

        const updatedUser = await prisma.user.update({
          where: { id: dbUser.id },
          data: {
            totalXp: { increment: totalEarnedNow },
            streakDays: nextStreak,
            lastActiveAt: now,
          },
        });

        // Compute DB stats for automatic badge checks
        const [totalActionsDb, blindCountDb, econQuizCountDb, regionGroups] =
          await Promise.all([
            prisma.activityLog.count({ where: { userId: dbUser.id } }),
            prisma.activityLog.count({
              where: { userId: dbUser.id, actionType: "BLIND_MAP_CORRECT" },
            }),
            prisma.activityLog.count({
              where: {
                userId: dbUser.id,
                actionType: "QUIZ_CORRECT",
                topicSlug: "ekonomi",
              },
            }),
            prisma.activityLog.findMany({
              where: { userId: dbUser.id, region: { not: null } },
              distinct: ["region"],
              select: { region: true },
            }),
          ]);

        const existingCodes = dbUser.badges.map((ub) => ub.badge.code);
        const qualifiedCodes = evaluateUnlockedBadgeCodes({
          totalActions: totalActionsDb,
          blindCorrectCount: blindCountDb,
          econQuizCorrectCount: econQuizCountDb,
          discoveredRegionsCount: regionGroups.length,
          streakDays: updatedUser.streakDays,
        });

        const newCodes = qualifiedCodes.filter((c) => !existingCodes.includes(c));
        const newlyUnlockedBadges: StudyActionResult["newlyUnlockedBadges"] = [];

        if (newCodes.length > 0) {
          const dbBadges = await prisma.badge.findMany({
            where: { code: { in: newCodes } },
          });
          for (const badge of dbBadges) {
            await prisma.userBadge.upsert({
              where: {
                userId_badgeId: { userId: dbUser.id, badgeId: badge.id },
              },
              update: {},
              create: { userId: dbUser.id, badgeId: badge.id },
            });
            newlyUnlockedBadges.push({
              code: badge.code,
              name: badge.name,
              icon: badge.icon,
              description: badge.description,
            });
          }
        }

        // Update active challenge progress
        const activeChallenges = await prisma.challenge.findMany({
          where: { isActive: true, endsAt: { gte: now } },
        });

        for (const ch of activeChallenges) {
          if (ch.topicSlug && ch.topicSlug !== input.topicSlug) continue;
          const uc = await prisma.userChallenge.upsert({
            where: {
              userId_challengeId: { userId: dbUser.id, challengeId: ch.id },
            },
            update: {
              progress: { increment: 1 },
            },
            create: {
              userId: dbUser.id,
              challengeId: ch.id,
              progress: 1,
            },
          });
          if (!uc.completedAt && uc.progress >= ch.targetCount) {
            await prisma.userChallenge.update({
              where: { id: uc.id },
              data: { completedAt: now },
            });
            await prisma.user.update({
              where: { id: dbUser.id },
              data: { totalXp: { increment: ch.xpReward } },
            });
          }
        }

        const finalUser = await prisma.user.findUnique({
          where: { id: dbUser.id },
          select: { totalXp: true, streakDays: true },
        });
        const finalXp = finalUser?.totalXp ?? updatedUser.totalXp;

        return {
          accepted: true,
          persistedToDb: true,
          isCorrect,
          explanation,
          earnedXp: totalEarnedNow,
          reason:
            streakBonus > 0 ? `${reason} + Günlük Seri Bonusu!` : reason,
          totalXp: finalXp,
          level: computeLevelProgress(finalXp),
          newlyUnlockedBadges,
          updatedStats: {
            totalXp: finalXp,
            totalActions: totalActionsDb,
            blindCorrectCount: blindCountDb,
            econQuizCorrectCount: econQuizCountDb,
            discoveredRegions: regionGroups
              .map((g) => g.region)
              .filter((r): r is string => Boolean(r)),
            streakDays: finalUser?.streakDays ?? updatedUser.streakDays,
            unlockedBadgeCodes: [...new Set([...existingCodes, ...newCodes])],
          },
        };
      }
      throw new Error("Kullanıcı bulunamadı.");
    }, { maxWait: 5000, timeout: 15000 });
  }

  // Fallback for unauthenticated preview mode
  stats.totalXp += earnedXp;
  const allUnlocked = evaluateUnlockedBadgeCodes({
    totalActions: stats.totalActions,
    blindCorrectCount: stats.blindCorrectCount,
    econQuizCorrectCount: stats.econQuizCorrectCount,
    discoveredRegionsCount: stats.discoveredRegions.length,
    streakDays: stats.streakDays,
  });

  const newCodes = allUnlocked.filter(
    (code) => !stats.unlockedBadgeCodes.includes(code)
  );
  stats.unlockedBadgeCodes = [
    ...new Set([...stats.unlockedBadgeCodes, ...newCodes]),
  ];
  const newlyUnlockedBadges = BADGE_RULES.filter((b) =>
    newCodes.includes(b.code)
  );

  return {
    accepted: true,
    persistedToDb: false,
    isCorrect,
    explanation,
    earnedXp,
    reason,
    totalXp: stats.totalXp,
    level: computeLevelProgress(stats.totalXp),
    newlyUnlockedBadges,
    updatedStats: stats,
  };
}
