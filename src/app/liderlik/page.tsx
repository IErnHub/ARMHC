"use client";

import { useState } from "react";
import { computeLevelProgress } from "@/lib/gamification";

const SAMPLE_WEEKLY = [
  { rank: 1, name: "Ayşe K.", xp: 640, streak: 7, badges: 4 },
  { rank: 2, name: "Mehmet D.", xp: 520, streak: 5, badges: 3 },
  { rank: 3, name: "Zeynep T.", xp: 415, streak: 4, badges: 3 },
  { rank: 4, name: "Eren A.", xp: 290, streak: 3, badges: 2 },
  { rank: 5, name: "Burak Y.", xp: 185, streak: 2, badges: 1 },
];

const SAMPLE_ALL_TIME = [
  { rank: 1, name: "Ayşe K.", xp: 1840, streak: 14, badges: 5 },
  { rank: 2, name: "Zeynep T.", xp: 1520, streak: 11, badges: 5 },
  { rank: 3, name: "Mehmet D.", xp: 1190, streak: 9, badges: 4 },
  { rank: 4, name: "Eren A.", xp: 860, streak: 6, badges: 3 },
  { rank: 5, name: "Burak Y.", xp: 540, streak: 4, badges: 2 },
];

export default function LeaderboardPage() {
  const [range, setRange] = useState<"weekly" | "all">("weekly");
  const rows = range === "weekly" ? SAMPLE_WEEKLY : SAMPLE_ALL_TIME;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
            🏆 KPSS Coğrafya Liderlik Tablosu
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Haftalık ve tüm zamanlar sıralaması (Hafta 11&apos;de PostgreSQL verisine bağlanacak)
          </p>
        </div>

        <div className="flex rounded-lg bg-slate-200 p-1 text-xs font-semibold dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setRange("weekly")}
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
            onClick={() => setRange("all")}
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
              <th className="px-4 py-3 text-right">Toplam XP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {rows.map((r) => {
              const lvl = computeLevelProgress(r.xp);
              return (
                <tr key={r.name}>
                  <td className="px-4 py-3 font-extrabold">#{r.rank}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                    {r.name}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    S{lvl.level} • {lvl.title}
                  </td>
                  <td className="px-4 py-3">🔥 {r.streak} gün</td>
                  <td className="px-4 py-3">🏅 {r.badges}</td>
                  <td className="px-4 py-3 text-right font-extrabold text-emerald-600 dark:text-emerald-400">
                    {r.xp} XP
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
