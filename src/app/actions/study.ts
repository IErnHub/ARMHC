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
import { persistStudy } from "@/lib/study-ledger";

import { randomBytes, randomInt } from "node:crypto";
import { issueRound, verifyRound } from "@/lib/blind-round";

const roundKey = process.env.AUTH_SECRET || randomBytes(32).toString("hex");

export async function startBlindRound(slug: string, visible: string[]) {
  if (!isValidTopicSlug(slug)) throw new Error("Geçersiz konu");
  const ids = new Set(z.array(z.string()).max(200).parse(visible));
  const pool = getTopicData(slug).items.filter((item) => ids.has(item.id));
  if (!pool.length) throw new Error("Hedef bulunamadı");
  const itemId = pool[randomInt(pool.length)].id;
  const user = (await auth())?.user?.id ?? "guest";
  return { itemId, round: issueRound(roundKey, user, slug, itemId) };
}

const studyInputSchema = z.object({
  actionType: z.enum(["EXPLORE_ITEM", "BLIND_MAP_CORRECT", "QUIZ_CORRECT"]),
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
    streakDays: z.number().int().min(0),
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

export async function recordStudyAction(
  rawInput: StudyActionInput,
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
      Math.floor(input.currentStats.blindCorrectCount),
    ),
    econQuizCorrectCount: Math.max(
      0,
      Math.floor(input.currentStats.econQuizCorrectCount),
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
    roundId = verifyRound(
      roundKey,
      userId ?? "guest",
      input.topicSlug,
      input.itemId ?? "",
      input.round ?? "",
    );
    if (!roundId) throw new Error("Hedef geçersiz veya süresi dolmuş.");
  }

  if (input.actionType === "QUIZ_CORRECT") {
    const question = topic.quizzes.find((q) => q.id === input.quizId);
    if (!question) {
      throw new Error("Soru bulunamadı.");
    }
    isCorrect = input.chosenOptionIndex === question.answer;
    explanation = question.explanation;
    resolvedItemId = question.id;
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

  if (userId) {
    return persistStudy(
      userId,
      input,
      resolvedItemId,
      regionName,
      roundId,
      explanation,
    );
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
    (code) => !stats.unlockedBadgeCodes.includes(code),
  );
  stats.unlockedBadgeCodes = [
    ...new Set([...stats.unlockedBadgeCodes, ...newCodes]),
  ];
  const newlyUnlockedBadges = BADGE_RULES.filter((b) =>
    newCodes.includes(b.code),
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
