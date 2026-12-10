export type StudyActionType =
  | "EXPLORE_ITEM"
  | "BLIND_MAP_CORRECT"
  | "QUIZ_CORRECT"
  | "DAILY_STREAK_BONUS"
  | "CHALLENGE_COMPLETE";

export const ACTION_XP_RULES: Record<
  StudyActionType,
  { xp: number; label: string }
> = {
  EXPLORE_ITEM: { xp: 5, label: "Harita öğesi keşfi" },
  BLIND_MAP_CORRECT: { xp: 20, label: "Dilsiz harita doğru konum" },
  QUIZ_CORRECT: { xp: 15, label: "KPSS test sorusu doğru yanıtı" },
  DAILY_STREAK_BONUS: { xp: 25, label: "Günlük seri (Streak) bonusu" },
  CHALLENGE_COMPLETE: { xp: 50, label: "Görev tamamlama" },
};

export interface LevelThreshold {
  level: number;
  title: string;
  minXp: number;
}

export const LEVEL_THRESHOLDS: LevelThreshold[] = [
  { level: 1, title: "Harita Çırağı", minXp: 0 },
  { level: 2, title: "Bölge Kaşifi", minXp: 150 },
  { level: 3, title: "Coğrafya Yolcusu", minXp: 400 },
  { level: 4, title: "Anadolu Uzmanı", minXp: 800 },
  { level: 5, title: "KPSS Harita Ustası", minXp: 1500 },
];

export interface BadgeRule {
  code: string;
  name: string;
  description: string;
  icon: string;
}

export const BADGE_RULES: BadgeRule[] = [
  {
    code: "FIRST_STEP",
    name: "İlk Adım",
    description: "İlk harita etkinliğini tamamla",
    icon: "🧭",
  },
  {
    code: "BLIND_HUNTER",
    name: "Dilsiz Harita Avcısı",
    description: "Dilsiz haritada 5 doğru konum bul",
    icon: "🎯",
  },
  {
    code: "ECON_MASTER",
    name: "Ekonomi & Tarım Ustası",
    description: "Ekonomi modülünde en az 5 soruyu doğru çöz",
    icon: "🌾",
  },
  {
    code: "SEVEN_REGIONS",
    name: "7 Bölge Fatihi",
    description: "7 farklı coğrafi bölgeden öğe keşfet",
    icon: "🗺️",
  },
  {
    code: "STREAK_7",
    name: "Seri Çalışkan",
    description: "7 günlük kesintisiz çalışma serisine ulaş",
    icon: "🔥",
  },
];

export interface LevelProgress {
  level: number;
  title: string;
  currentXp: number;
  nextLevelXp: number | null;
  remainingToNext: number;
  progressPercent: number;
}

export function computeLevelProgress(totalXp: number): LevelProgress {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let current = LEVEL_THRESHOLDS[0];
  let next: LevelThreshold | null = LEVEL_THRESHOLDS[1] ?? null;

  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (safeXp >= LEVEL_THRESHOLDS[i].minXp) {
      current = LEVEL_THRESHOLDS[i];
      next = LEVEL_THRESHOLDS[i + 1] ?? null;
    }
  }

  if (!next) {
    return {
      level: current.level,
      title: current.title,
      currentXp: safeXp,
      nextLevelXp: null,
      remainingToNext: 0,
      progressPercent: 100,
    };
  }

  const span = next.minXp - current.minXp;
  const gained = safeXp - current.minXp;
  return {
    level: current.level,
    title: current.title,
    currentXp: safeXp,
    nextLevelXp: next.minXp,
    remainingToNext: Math.max(0, next.minXp - safeXp),
    progressPercent: Math.min(100, Math.round((gained / span) * 100)),
  };
}

export interface BadgeEvaluationInput {
  totalActions: number;
  blindCorrectCount: number;
  econQuizCorrectCount: number;
  discoveredRegionsCount: number;
  streakDays: number;
}

export function evaluateUnlockedBadgeCodes(
  stats: BadgeEvaluationInput
): string[] {
  const unlocked: string[] = [];
  if (stats.totalActions >= 1) unlocked.push("FIRST_STEP");
  if (stats.blindCorrectCount >= 5) unlocked.push("BLIND_HUNTER");
  if (stats.econQuizCorrectCount >= 5) unlocked.push("ECON_MASTER");
  if (stats.discoveredRegionsCount >= 7) unlocked.push("SEVEN_REGIONS");
  if (stats.streakDays >= 7) unlocked.push("STREAK_7");
  return unlocked;
}
