import type { StudyActionInput, StudyActionResult } from "@/app/actions/study";
import {
  ACTION_XP_RULES,
  computeLevelProgress,
  evaluateUnlockedBadgeCodes,
} from "./gamification";
import { prisma } from "./prisma";

import { activeWindow, nextStudyDay } from "./study-calendar";

// Only called after the server has verified the player's answer.
export async function persistStudy(
  userId: string,
  input: StudyActionInput,
  resolvedItemId: string | null,
  regionName: string | null,
  roundId: string | null,
  explanation?: string,
): Promise<StudyActionResult> {
  const { xp: earnedXp, label: reason } = ACTION_XP_RULES[input.actionType];
  const stats = input.currentStats;
  return prisma.$transaction(
    async (prisma) => {
      // Serialize awards for this player, including concurrent tabs.
      await prisma.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      const dbUser = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          activities: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { createdAt: true },
          },
          badges: { include: { badge: true } },
        },
      });

      if (!dbUser) throw new Error("Kullanıcı bulunamadı.");
      if (
        roundId &&
        (await prisma.activityLog.findUnique({ where: { id: roundId } }))
      ) {
        throw new Error("Bu tur daha önce kaydedildi.");
      }
      const now = new Date();
      if (input.actionType !== "BLIND_MAP_CORRECT") {
        const midnight = new Date(now);
        midnight.setUTCHours(0, 0, 0, 0);
        const prior = await prisma.activityLog.findFirst({
          where: {
            userId,
            actionType: input.actionType,
            topicSlug: input.topicSlug,
            itemId: resolvedItemId,
            createdAt: { gte: midnight },
          },
          select: { id: true },
        });
        if (prior) {
          return {
            accepted: false,
            persistedToDb: false,
            earnedXp: 0,
            isCorrect: true,
            explanation,
            reason: input.actionType === "QUIZ_CORRECT" ? "Bu sorunun puanını bugün aldın." : "Bu öğe bugün keşfedildi.",
            totalXp: dbUser.totalXp,
            level: computeLevelProgress(dbUser.totalXp),
            newlyUnlockedBadges: [],
            updatedStats: { ...stats, totalXp: dbUser.totalXp },
          };
        }
      }
      const { days: nextStreak, continues } = nextStudyDay(
        dbUser.activities[0]?.createdAt,
        dbUser.streakDays,
        now,
      );
      const streakBonus = continues ? ACTION_XP_RULES.DAILY_STREAK_BONUS.xp : 0;
      let challengeBonus = 0;
      const activeChallenges = await prisma.challenge.findMany({
        where: {
          ...activeWindow(now),
          progresses: { none: { userId, completedAt: { not: null } } },
        },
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
          challengeBonus += ch.xpReward;
        }
      }

      const totalEarnedNow = earnedXp + streakBonus + challengeBonus;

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
      const rules = await prisma.badge.findMany();
      const qualifiedCodes = evaluateUnlockedBadgeCodes(
        {
          totalActions: totalActionsDb,
          blindCorrectCount: blindCountDb,
          econQuizCorrectCount: econQuizCountDb,
          discoveredRegionsCount: regionGroups.length,
          streakDays: updatedUser.streakDays,
        },
        rules,
      );

      const newCodes = qualifiedCodes.filter((c) => !existingCodes.includes(c));
      const newlyUnlockedBadges: StudyActionResult["newlyUnlockedBadges"] = [];

      if (newCodes.length > 0) {
        const dbBadges = rules.filter((badge) => newCodes.includes(badge.code));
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

      return {
        accepted: true,
        persistedToDb: true,
        isCorrect: true,
        explanation,
        earnedXp: totalEarnedNow,
        reason: [
          reason,
          streakBonus && "Günlük seri",
          challengeBonus && `Görev +${challengeBonus} XP`,
        ]
          .filter(Boolean)
          .join(" · "),
        totalXp: updatedUser.totalXp,
        level: computeLevelProgress(updatedUser.totalXp),
        newlyUnlockedBadges,
        updatedStats: {
          totalXp: updatedUser.totalXp,
          totalActions: totalActionsDb,
          blindCorrectCount: blindCountDb,
          econQuizCorrectCount: econQuizCountDb,
          discoveredRegions: regionGroups
            .map((g) => g.region)
            .filter((r): r is string => Boolean(r)),
          streakDays: updatedUser.streakDays,
          unlockedBadgeCodes: [...new Set([...existingCodes, ...newCodes])],
        },
      };
    },
    { maxWait: 5000, timeout: 15000 },
  );
}
