import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { computeLevelProgress } from "@/lib/gamification";
import { standings } from "@/lib/leaderboard";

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
      mine: null,
      signedIn: false,
      range,
      rows: FALLBACK_ROWS.map((r, idx) => ({
        rank: idx + 1,
        me: false,
        ...r,
        level: computeLevelProgress(r.xp),
      })),
    });
  }

  const session = await auth();
  const result = await standings(range, session?.user?.id ?? null);
  return NextResponse.json(
    { source: "database", range, ...result },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
