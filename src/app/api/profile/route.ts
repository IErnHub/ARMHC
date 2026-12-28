import { badgeStats } from "@/lib/badge-stats";
import { activeWindow, visibleStreak } from "@/lib/study-calendar";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { badgeProgress, computeLevelProgress } from "@/lib/gamification";
import { activityWindow, profileStats } from "@/lib/profile-stats";
import { getAllTopicsData } from "@/lib/geo/topics-loader";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || !process.env.DATABASE_URL) {
    return NextResponse.json({ authenticated: false });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      totalXp: true,
      streakDays: true,
      badges: {
        include: { badge: true },
        orderBy: { unlockedAt: "desc" },
      },
      activities: {
        orderBy: { createdAt: "desc" },
        take: 15,
      },
    },
  });

  if (!user) {
    return NextResponse.json({ authenticated: false });
  }

  const now = new Date();
  const [allBadges, challenges, daily, entries, counts] = await Promise.all([
    prisma.badge.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.challenge.findMany({
      where: activeWindow(now),
      include: { progresses: { where: { userId: user.id } } },
    }),
    prisma.$queryRaw<{ day: string; xp: number; count: number }[]>`
      SELECT to_char("createdAt", 'YYYY-MM-DD') AS day,
        SUM("xpEarned")::integer AS xp, COUNT(*)::integer AS count
      FROM "ActivityLog"
      WHERE "userId" = ${user.id} AND "createdAt" >= ${activityWindow(now)} AND "createdAt" <= ${now}
      GROUP BY 1`,
    prisma.activityLog.groupBy({
      by: ["topicSlug", "actionType", "itemId"],
      where: {
        userId: user.id,
        actionType: { in: ["EXPLORE_ITEM", "QUIZ_CORRECT"] },
        itemId: { not: null },
      },
    }),
    badgeStats(prisma, user.id),
  ]);
  const streakDays = visibleStreak(
    user.activities[0]?.createdAt,
    user.streakDays,
    now,
  );
  const [totalActions, blindCorrectCount, econQuizCorrectCount, regions] =
    counts;
  const metrics = {
    totalActions,
    blindCorrectCount,
    econQuizCorrectCount,
    discoveredRegionsCount: regions.length,
    streakDays,
  };
  const topics = getAllTopicsData();
  return NextResponse.json({
    authenticated: true,
    user: {
      name: user.name,
      email: user.email,
      role: user.role,
      totalXp: user.totalXp,
      streakDays,
      level: computeLevelProgress(user.totalXp),
    },
    unlockedBadgeCodes: user.badges.map((ub) => ub.badge.code),
    allBadges: allBadges.map((b) => ({
      ...b,
      progress: badgeProgress(metrics, b),
      unlockedAt: user.badges.find((u) => u.badgeId === b.id)?.unlockedAt,
    })),
    stats: profileStats(now, daily, entries, topics),
    activities: user.activities.map((activity) => {
      const topic = topics.find((t) => t.slug === activity.topicSlug);
      const name =
        activity.actionType === "QUIZ_CORRECT"
          ? undefined
          : topic?.items.find((i) => i.id === activity.itemId)?.name;
      return {
        ...activity,
        topicTitle: topic?.title ?? activity.topicSlug,
        itemName: name,
      };
    }),
    challenges: challenges.map((ch) => ({
      id: ch.id,
      title: ch.title,
      description: ch.description,
      targetCount: ch.targetCount,
      xpReward: ch.xpReward,
      progress: ch.progresses[0]?.progress ?? 0,
      completed: Boolean(ch.progresses[0]?.completedAt),
    })),
  });
}
