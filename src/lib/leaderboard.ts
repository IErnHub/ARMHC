import { Prisma } from "@prisma/client";
import { visibleStreak } from "./study-calendar";
import { computeLevelProgress } from "./gamification";
import { prisma } from "./prisma";

export type Period = "weekly" | "all";
export async function standings(range: Period, viewer: string | null) {
  const now = new Date();
  const cutoff = new Date(+now - 7 * 86400000);
  const scores =
    range === "weekly"
      ? Prisma.sql`
   SELECT "userId" AS id, SUM("xpEarned")::float8 AS xp
   FROM "ActivityLog" WHERE "createdAt" >= ${cutoff} AND "createdAt" <= ${now} GROUP BY "userId" HAVING SUM("xpEarned") > 0
 `
      : Prisma.sql`SELECT id,"totalXp"::float8 AS xp FROM "User" WHERE "totalXp" > 0`;
  const ranked = await prisma.$queryRaw<
    { id: string; xp: number; rank: number }[]
  >`
 WITH scores AS (${scores}), ranked AS (
  SELECT s.id,s.xp,(row_number() OVER (ORDER BY s.xp DESC,u."createdAt",s.id))::int AS rank
  FROM scores s JOIN "User" u ON u.id=s.id
 )
 SELECT * FROM ranked WHERE rank <= 25 OR id=${viewer} ORDER BY rank`;
  const users = await prisma.user.findMany({
    where: { id: { in: ranked.map((r) => r.id) } },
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
  const byId = new Map(users.map((u) => [u.id, u]));
  const results = ranked.flatMap(({ id, rank, xp }) => {
    const u = byId.get(id);
    return u
      ? [
          {
            rank,
            xp,
            name: u.name,
            me: id === viewer,
            streakDays: visibleStreak(
              u.activities[0]?.createdAt,
              u.streakDays,
              now,
            ),
            badgesCount: u._count.badges,
            level: computeLevelProgress(u.totalXp),
          },
        ]
      : [];
  });
  return {
    rows: results.filter((r) => r.rank <= 25),
    mine: results.find((r) => r.me) ?? null,
    signedIn: !!viewer,
  };
}
export type Standing = Awaited<ReturnType<typeof standings>>["rows"][number];
