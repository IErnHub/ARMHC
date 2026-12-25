"use client";

import { useEffect, useState } from "react";
import type { LevelProgress } from "@/lib/gamification";

interface LeaderboardRow {
  rank: number;
  name: string;
  xp: number;
  streakDays: number;
  badgesCount: number;
  level: LevelProgress;
}

export default function LeaderboardPage() {
  const [range, setRange] = useState<"weekly" | "all">("weekly");
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [source, setSource] = useState<"database" | "preview">("preview");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(`/api/leaderboard?range=${range}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setRows(data.rows ?? []);
        setSource(data.source === "database" ? "database" : "preview");
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
            🏆 KPSS Coğrafya Liderlik Tablosu
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {source === "database"
              ? "PostgreSQL veritabanından canlı sıralama"
              : "Önizleme verisi (Veritabanı bağlandığında canlı güncellenir)"}
          </p>
        </div>

        <div className="flex rounded-lg bg-slate-200 p-1 text-xs font-semibold dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setRange("weekly");
            }}
            className={`rounded-md px-3 py-1.5 ${
              range === "weekly"
                ? "bg-emerald-600 text-white"
                : "text-slate-700 dark:text-slate-300"
            }`}
          >
            Haftalık
          </button>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setRange("all");
            }}
            className={`rounded-md px-3 py-1.5 ${
              range === "all"
                ? "bg-emerald-600 text-white"
                : "text-slate-700 dark:text-slate-300"
            }`}
          >
            Tüm Zamanlar
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
            <tr>
              <th className="px-4 py-3">Sıra</th>
              <th className="px-4 py-3">Öğrenci</th>
              <th className="px-4 py-3">Seviye</th>
              <th className="px-4 py-3">Seri</th>
              <th className="px-4 py-3">Rozet</th>
              <th className="px-4 py-3 text-right">
                {range === "weekly" ? "Haftalık XP" : "Toplam XP"}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {loading ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-6 text-center text-slate-500 dark:text-slate-400"
                >
                  Yükleniyor...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-6 text-center text-slate-500 dark:text-slate-400"
                >
                  Henüz bu zaman aralığında kayıtlı etkinlik yok.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={`${r.rank}-${r.name}`}>
                  <td className="px-4 py-3 font-extrabold">#{r.rank}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                    {r.name}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    S{r.level.level} • {r.level.title}
                  </td>
                  <td className="px-4 py-3">🔥 {r.streakDays} gün</td>
                  <td className="px-4 py-3">🏅 {r.badgesCount}</td>
                  <td className="px-4 py-3 text-right font-extrabold text-emerald-600 dark:text-emerald-400">
                    {r.xp} XP
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
