import { activeWindow, visibleStreak } from "@/lib/study-calendar";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { computeLevelProgress } from "@/lib/gamification";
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

  const allBadges = await prisma.badge.findMany({
    orderBy: { createdAt: "asc" },
  });

  const challenges = await prisma.challenge.findMany({
    where: activeWindow(new Date()),
    include: {
      progresses: {
        where: { userId: user.id },
      },
    },
  });

  return NextResponse.json({
    authenticated: true,
    user: {
      name: user.name,
      email: user.email,
      role: user.role,
      totalXp: user.totalXp,
      streakDays: visibleStreak(user.activities[0]?.createdAt, user.streakDays),
      level: computeLevelProgress(user.totalXp),
    },
    unlockedBadgeCodes: user.badges.map((ub) => ub.badge.code),
    allBadges,
    activities: user.activities,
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
