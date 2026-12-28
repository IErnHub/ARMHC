"use client";

import { StudyOverview } from "./StudyOverview";
import type { ProfileStats } from "@/lib/profile-stats";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSessionStats } from "@/lib/client-storage";
import {
  ACTION_XP_RULES,
  BADGE_RULES,
  badgeProgress,
  defaultBadgeRules,
  computeLevelProgress,
  LEVEL_THRESHOLDS,
  type LevelProgress,
} from "@/lib/gamification";

interface DbProfileResponse {
  authenticated: boolean;
  stats?: ProfileStats;
  user?: {
    name: string;
    email: string;
    role: string;
    totalXp: number;
    streakDays: number;
    level: LevelProgress;
  };
  unlockedBadgeCodes?: string[];
  allBadges?: {
    id: string;
    code: string;
    name: string;
    description: string;
    icon: string;
    progress: ReturnType<typeof badgeProgress>;
    unlockedAt?: string;
  }[];
  activities?: {
    id: string;
    actionType: string;
    topicSlug: string;
    topicTitle: string;
    itemName?: string;
    itemId: string | null;
    xpEarned: number;
    createdAt: string;
  }[];
  challenges?: {
    id: string;
    title: string;
    description: string;
    targetCount: number;
    xpReward: number;
    progress: number;
    completed: boolean;
  }[];
}

export default function ProfilePage() {
  const localStats = useSessionStats();
  const [dbProfile, setDbProfile] = useState<DbProfileResponse | null>(null);

  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/profile", { signal: controller.signal, cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((data: DbProfileResponse) => setDbProfile(data))
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);
  if (failed)
    return (
      <div role="alert" className="p-10 text-center">
        Profil yüklenemedi.{" "}
        <button onClick={() => location.reload()} className="underline">
          Tekrar dene
        </button>
      </div>
    );
  if (!dbProfile)
    return (
      <p role="status" className="p-10 text-center">
        Çalışmaların yükleniyor…
      </p>
    );

  const isAuthed = Boolean(dbProfile?.authenticated && dbProfile.user);
  const totalXp = isAuthed ? dbProfile.user!.totalXp : localStats.totalXp;
  const streakDays = isAuthed
    ? dbProfile.user!.streakDays
    : localStats.streakDays;
  const level = isAuthed
    ? dbProfile.user!.level
    : computeLevelProgress(localStats.totalXp);
  const unlockedCodes = isAuthed
    ? (dbProfile.unlockedBadgeCodes ?? [])
    : localStats.unlockedBadgeCodes;
  const badgesList = isAuthed
    ? (dbProfile.allBadges ?? [])
    : BADGE_RULES.map((b) => ({
        ...b,
        unlockedAt: undefined,
        progress: badgeProgress(
          {
            ...localStats,
            discoveredRegionsCount: localStats.discoveredRegions.length,
          },
          defaultBadgeRules.find((r) => r.code === b.code),
        ),
      }));

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 [overflow-wrap:anywhere]">
      {!isAuthed && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          <span>
            Şu an misafir oturumundaki ilerlemeyi görüyorsun. Puanlarının
            veritabanına kaydedilmesi için giriş yapabilirsin.
          </span>
          <Link
            href="/giris"
            className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-500"
          >
            Giriş Yap
          </Link>
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="rounded-full bg-emerald-600/15 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              Seviye {level.level} • {level.title}
            </span>
            <h1 className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
              {isAuthed ? dbProfile.user!.name : "Misafir profili"}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {isAuthed
                ? `${dbProfile.user!.role === "ADMIN" ? "Yönetici" : "Öğrenci"} • `
                : `Keşfedilen Bölge: ${localStats.discoveredRegions.length}/7 • `}
              Seri: 🔥 {streakDays} gün
            </p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
              {totalXp} XP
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

      {isAuthed && dbProfile.stats && <StudyOverview stats={dbProfile.stats} />}
      {!isAuthed && (
        <section className="rounded-2xl bg-teal-950 p-6 text-white">
          <h2 className="text-xl font-bold">Çalışmalarını takip et</h2>
          <p className="my-3">
            Haftalık XP grafiğin, çalışma takvimin ve konu ilerlemen giriş
            yaptıktan sonra burada görünür.
          </p>
          <Link
            className="inline-block rounded-xl bg-teal-300 px-4 py-3 font-bold text-teal-950"
            href="/"
          >
            Haritayı aç →
          </Link>
        </section>
      )}
      {isAuthed && dbProfile?.challenges && dbProfile.challenges.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
            🎯 Aktif Görevler
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {dbProfile.challenges.map((ch) => {
              const pct = Math.min(
                100,
                Math.round((ch.progress / ch.targetCount) * 100),
              );
              return (
                <div
                  key={ch.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                    <span>{ch.title}</span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      +{ch.xpReward} XP
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                    {ch.description}
                  </p>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    {ch.completed
                      ? "✅ Tamamlandı"
                      : `${Math.min(ch.progress, ch.targetCount)} / ${ch.targetCount}`}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
            🏅 Rozetler ({unlockedCodes.length}/{badgesList.length})
          </h2>
          <div className="space-y-2">
            {!badgesList.length && <p>Henüz rozet tanımlanmadı.</p>}
            {badgesList.map((b) => {
              const earned = unlockedCodes.includes(b.code),
                progress = b.progress;
              return (
                <article
                  key={b.code}
                  className={`flex items-start gap-3 rounded-xl border p-3 text-xs ${earned ? "bg-amber-50 border-amber-300 dark:bg-amber-950/40" : "border-slate-200 dark:border-slate-700"}`}
                >
                  <span
                    aria-hidden
                    className={earned ? "text-2xl" : "text-2xl grayscale"}
                  >
                    {b.icon}
                  </span>
                  <div className="min-w-0 flex-1 wrap-anywhere">
                    <h3 className="font-bold text-sm">{b.name}</h3>
                    <p className="my-1">{b.description}</p>
                    {earned ? (
                      <strong className="text-emerald-700 dark:text-emerald-300">
                        ✓ Kazanıldı{" "}
                        {b.unlockedAt &&
                          new Date(b.unlockedAt).toLocaleDateString("tr-TR")}
                      </strong>
                    ) : progress ? (
                      <>
                        <div className="flex justify-between gap-2">
                          <span>{progress.label}</span>
                          <strong>
                            {progress.value}/{progress.target}
                          </strong>
                        </div>
                        <progress
                          className="w-full h-2 accent-teal-600"
                          aria-label={b.name}
                          value={progress.value}
                          max={progress.target}
                        />
                      </>
                    ) : (
                      "Kilitli"
                    )}
                  </div>
                </article>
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
                    {k === "CHALLENGE_COMPLETE"
                      ? "Göreve göre"
                      : "+" + rule.xp + " XP"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {isAuthed && dbProfile?.activities && dbProfile.activities.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
            📜 Son Puan Geçmişi
          </h2>
          <div className="space-y-1.5 text-xs">
            {dbProfile.activities.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-950"
              >
                <span>
                  <strong>{a.topicTitle}</strong> ·{" "}
                  {ACTION_XP_RULES[a.actionType as keyof typeof ACTION_XP_RULES]
                    ?.label ?? "Etkinlik"}
                  {a.itemName && " · " + a.itemName}
                  <time className="block opacity-75" dateTime={a.createdAt}>
                    {new Date(a.createdAt).toLocaleString("tr-TR", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "UTC",
                    })}{" "}
                    UTC
                  </time>
                </span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  +{a.xpEarned} XP
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
