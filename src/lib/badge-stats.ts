import type { Prisma } from "@prisma/client";
export async function badgeStats(
  prisma: Prisma.TransactionClient,
  userId: string,
) {
  return Promise.all([
    prisma.activityLog.count({ where: { userId } }),
    prisma.activityLog.count({
      where: { userId, actionType: "BLIND_MAP_CORRECT" },
    }),
    prisma.activityLog.count({
      where: {
        userId,
        actionType: "QUIZ_CORRECT",
        topicSlug: "ekonomi",
      },
    }),
    prisma.activityLog.findMany({
      where: { userId, region: { not: null } },
      distinct: ["region"],
      select: { region: true },
    }),
  ] as const);
}
