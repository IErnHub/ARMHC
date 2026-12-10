"use server";

import {
  ACTION_XP_RULES,
  BADGE_RULES,
  computeLevelProgress,
  evaluateUnlockedBadgeCodes,
  type LevelProgress,
  type StudyActionType,
} from "@/lib/gamification";
import { getTopicData, isValidTopicSlug } from "@/lib/geo/topics-loader";

export interface StudyActionInput {
  actionType: StudyActionType;
  topicSlug: string;
  itemId?: string;
  quizId?: string;
  chosenOptionIndex?: number;
  currentStats: {
    totalXp: number;
    totalActions: number;
    blindCorrectCount: number;
    econQuizCorrectCount: number;
    discoveredRegions: string[];
    streakDays: number;
    unlockedBadgeCodes: string[];
  };
}

export interface StudyActionResult {
  accepted: boolean;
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
  input: StudyActionInput
): Promise<StudyActionResult> {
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
  let reason = ACTION_XP_RULES[input.actionType].label;

  if (input.actionType === "QUIZ_CORRECT") {
    const question = topic.quizzes.find((q) => q.id === input.quizId);
    if (!question) {
      throw new Error("Soru bulunamadı.");
    }
    isCorrect = input.chosenOptionIndex === question.answer;
    explanation = question.explanation;
    if (!isCorrect) {
      return {
        accepted: false,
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
  } else if (input.actionType === "BLIND_MAP_CORRECT") {
    const item = topic.items.find((i) => i.id === input.itemId);
    if (!item) {
      throw new Error("Harita öğesi bulunamadı.");
    }
    isCorrect = true;
    earnedXp = ACTION_XP_RULES.BLIND_MAP_CORRECT.xp;
    stats.totalActions += 1;
    stats.blindCorrectCount += 1;
    if (item.region) {
      const mainRegion = item.region.split("(")[0].trim();
      if (mainRegion && !stats.discoveredRegions.includes(mainRegion)) {
        stats.discoveredRegions.push(mainRegion);
      }
    }
  } else if (input.actionType === "EXPLORE_ITEM") {
    const item = topic.items.find((i) => i.id === input.itemId);
    if (!item) {
      throw new Error("Harita öğesi bulunamadı.");
    }
    earnedXp = ACTION_XP_RULES.EXPLORE_ITEM.xp;
    stats.totalActions += 1;
    if (item.region) {
      const mainRegion = item.region.split("(")[0].trim();
      if (mainRegion && !stats.discoveredRegions.includes(mainRegion)) {
        stats.discoveredRegions.push(mainRegion);
      }
    }
  } else {
    earnedXp = ACTION_XP_RULES[input.actionType].xp;
    stats.totalActions += 1;
    reason = ACTION_XP_RULES[input.actionType].label;
  }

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
