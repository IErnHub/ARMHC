import { visibleStreak } from "@/lib/study-calendar";
import { NextResponse } from "next/server";
import { computeLevelProgress } from "@/lib/gamification";
import { prisma } from "@/lib/prisma";

const FALLBACK_ROWS = [
  { name: "Ayşe Kaya", xp: 840, streakDays: 7, badgesCount: 2 },
  { name: "Eren Aydın", xp: 460, streakDays: 4, badgesCount: 1 },
];

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const range = searchParams.get("range") === "weekly" ? "weekly" : "all";

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({
      source: "preview",
      range,
      rows: FALLBACK_ROWS.map((r, idx) => ({
        rank: idx + 1,
        ...r,
        level: computeLevelProgress(r.xp),
      })),
    });
  }

  if (range === "all") {
    const users = await prisma.user.findMany({
      orderBy: { totalXp: "desc" },
      take: 25,
      select: {
        id: true,
        name: true,
        totalXp: true,
        streakDays: true,
        activities: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { createdAt: true },
        },
        _count: { select: { badges: true } },
      },
    });

    return NextResponse.json({
      source: "database",
      range,
      rows: users.map((u, idx) => ({
        rank: idx + 1,
        name: u.name,
        xp: u.totalXp,
        streakDays: visibleStreak(u.activities[0]?.createdAt, u.streakDays),
        badgesCount: u._count.badges,
        level: computeLevelProgress(u.totalXp),
      })),
    });
  }

  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const grouped = await prisma.activityLog.groupBy({
    by: ["userId"],
    where: { createdAt: { gte: weekAgo } },
    _sum: { xpEarned: true },
    orderBy: { _sum: { xpEarned: "desc" } },
    take: 25,
  });

  const userIds = grouped.map((g) => g.userId);
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: {
      id: true,
      name: true,
      totalXp: true,
      streakDays: true,
      activities: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { createdAt: true },
      },
      _count: { select: { badges: true } },
    },
  });
  const userMap = new Map(users.map((u) => [u.id, u]));

  return NextResponse.json({
    source: "database",
    range,
    rows: grouped.map((g, idx) => {
      const u = userMap.get(g.userId);
      const weeklyXp = g._sum.xpEarned ?? 0;
      return {
        rank: idx + 1,
        name: u?.name ?? "Oyuncu",
        xp: weeklyXp,
        streakDays: visibleStreak(
          u?.activities[0]?.createdAt,
          u?.streakDays ?? 0,
        ),
        badgesCount: u?._count.badges ?? 0,
        level: computeLevelProgress(u?.totalXp ?? weeklyXp),
      };
    }),
  });
}
