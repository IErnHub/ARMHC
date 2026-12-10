"use client";

import { useSessionStats } from "@/lib/client-storage";
import {
  ACTION_XP_RULES,
  BADGE_RULES,
  computeLevelProgress,
  LEVEL_THRESHOLDS,
} from "@/lib/gamification";

export default function ProfilePage() {
  const stats = useSessionStats();
  const level = computeLevelProgress(stats.totalXp);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="rounded-full bg-emerald-600/15 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              Seviye {level.level} • {level.title}
            </span>
            <h1 className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
              Oyuncu Profili &amp; Başarımlar
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Keşfedilen Bölge: {stats.discoveredRegions.length}/7 • Toplam Etkinlik: {stats.totalActions} • Seri: 🔥 {stats.streakDays} gün
            </p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
              {stats.totalXp} XP
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {level.nextLevelXp
                ? `Sonraki seviyeye ${level.remainingToNext} XP kaldı`
                : "En yüksek seviyedesin!"}
            </div>
          </div>
        </div>

        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
            style={{ width: `${level.progressPercent}%` }}
          />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
            🏅 Rozetler ({stats.unlockedBadgeCodes.length}/{BADGE_RULES.length})
          </h2>
          <div className="space-y-2">
            {BADGE_RULES.map((b) => {
              const unlocked = stats.unlockedBadgeCodes.includes(b.code);
              return (
                <div
                  key={b.code}
                  className={`flex items-center justify-between rounded-xl border p-3 text-xs ${
                    unlocked
                      ? "border-amber-400/60 bg-amber-500/10"
                      : "border-slate-200 bg-slate-50 opacity-65 dark:border-slate-800 dark:bg-slate-950"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl">{b.icon}</span>
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {b.name}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">
                        {b.description}
                      </div>
                    </div>
                  </div>
                  <span className="font-bold">
                    {unlocked ? "✅ Açık" : "🔒 Kilitli"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
              📈 Seviye Eşikleri
            </h2>
            <div className="space-y-1.5 text-xs">
              {LEVEL_THRESHOLDS.map((lvl) => (
                <div
                  key={lvl.level}
                  className={`flex justify-between rounded-lg px-3 py-2 ${
                    level.level === lvl.level
                      ? "bg-emerald-600/15 font-bold text-emerald-700 dark:text-emerald-300"
                      : "bg-slate-50 text-slate-700 dark:bg-slate-950 dark:text-slate-300"
                  }`}
                >
                  <span>
                    Seviye {lvl.level} — {lvl.title}
                  </span>
                  <span>{lvl.minXp} XP</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
              ⚡ Puan Kazanma Kuralları
            </h2>
            <div className="space-y-1.5 text-xs">
              {Object.entries(ACTION_XP_RULES).map(([k, rule]) => (
                <div
                  key={k}
                  className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-950"
                >
                  <span>{rule.label}</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    +{rule.xp} XP
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
