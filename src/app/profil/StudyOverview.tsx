import Link from "next/link";
import { useState } from "react";
import type { ProfileStats } from "@/lib/profile-stats";

const dateLabel = (
  day: string,
  format: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) =>
  new Date(day + "T00:00:00Z").toLocaleDateString("tr-TR", {
    ...format,
    timeZone: "UTC",
  });
const card =
  "rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-[#102c3c]";
export function StudyOverview({ stats }: { stats: ProfileStats }) {
  const [offset, setOffset] = useState(0);
  const [mode, setMode] = useState<"map" | "quiz">("map");
  const [picked, setPicked] = useState(27);
  const week = stats.days.slice(21 - offset, 28 - offset);
  const peak = Math.max(1, ...week.map((d) => d.xp));
  const total = week.reduce((sum, d) => sum + d.xp, 0);
  const day = stats.days[picked];
  const metric = mode === "map" ? "discovered" : "correct";
  const limit = mode === "map" ? "items" : "questions";
  const max = stats.progress.reduce((sum, row) => sum + row[limit], 0);
  const done = stats.progress.reduce((sum, row) => sum + row[metric], 0);
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <div className="grid gap-4">
        <article className={card}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">Haftalık XP</h2>
            <select
              aria-label="Hafta seç"
              className="rounded-lg border border-slate-400/40 bg-white text-slate-900 dark:bg-slate-900 dark:text-white p-2 text-sm"
              value={offset}
              onChange={(e) => setOffset(Number(e.target.value))}
            >
              {[0, 7, 14, 21].map((n) => (
                <option
                  className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white"
                  key={n}
                  value={n}
                >
                  {n === 0
                    ? "Son 7 gün"
                    : dateLabel(stats.days[21 - n].day) +
                      " – " +
                      dateLabel(stats.days[27 - n].day)}
                </option>
              ))}
            </select>
          </div>
          <div className="my-3 flex flex-wrap items-baseline gap-3">
            <strong className="text-3xl">{total} XP</strong>
            <span className="text-sm opacity-80">
              {week.filter((d) => d.count > 0).length} aktif gün
            </span>
          </div>
          <div className="flex gap-1.5">
            {week.map((d) => (
              <div
                key={d.day}
                className="flex min-w-0 flex-1 flex-col items-center gap-1 text-xs"
                title={dateLabel(d.day)}
              >
                <span className="font-bold">{d.xp}</span>
                <div className="flex h-24 w-4/5 items-end rounded-md bg-slate-100 dark:bg-slate-800">
                  <div
                    className="w-full rounded-md bg-gradient-to-t from-emerald-700 to-teal-400"
                    style={{
                      height: d.xp
                        ? Math.max(4, (d.xp * 100) / peak) + "%"
                        : "0%",
                    }}
                  />
                </div>
                <span>{dateLabel(d.day, { weekday: "short" })}</span>
              </div>
            ))}
          </div>
        </article>
        <article className={card}>
          <h2 className="font-bold">Çalışma takvimi</h2>
          <p className="mt-1 text-xs opacity-80">
            Son 28 gün · Yeşil günlerde etkinlik var. Yeni gün Türkiye saatiyle
            03.00’te başlar (00.00 UTC).
          </p>
          <div className="my-3 grid grid-cols-7 gap-1">
            {stats.days.slice(0, 7).map((d) => (
              <span
                key={"weekday-" + d.day}
                className="text-center text-xs opacity-80"
              >
                {dateLabel(d.day, { weekday: "short" })}
              </span>
            ))}
            {stats.days.map((d, i) => (
              <button
                key={d.day}
                onClick={() => setPicked(i)}
                aria-label={
                  dateLabel(d.day) +
                  ", " +
                  d.count +
                  " etkinlik, " +
                  d.xp +
                  " XP"
                }
                aria-pressed={i === picked}
                className={`min-h-10 rounded-lg text-sm font-semibold ${i === picked ? "ring-2 ring-teal-500 ring-offset-1" : ""} ${d.count ? "bg-emerald-700 text-white" : "bg-slate-100 dark:bg-slate-800"}`}
              >
                {Number(d.day.slice(-2))}
              </button>
            ))}
          </div>
          <p aria-live="polite" className="text-sm">
            {dateLabel(day.day)} · {day.count} etkinlik · {day.xp} XP
          </p>
        </article>
      </div>
      <article className={card}>
        <h2 className="font-bold">Konu ilerlemesi</h2>
        <div className="atlas-tabs my-3">
          {(["map", "quiz"] as const).map((key) => (
            <button
              key={key}
              className={`min-h-11 flex-1 cursor-pointer rounded-lg text-sm ${mode === key ? "bg-emerald-700 text-white" : ""}`}
              aria-pressed={key === mode}
              onClick={() => setMode(key)}
            >
              {key === "map" ? "Keşifler" : "Testler"}
            </button>
          ))}
        </div>
        <p className="mb-4 text-sm">
          <strong>
            {done} / {max}
          </strong>{" "}
          {mode === "map"
            ? "farklı yer keşfedildi"
            : "farklı soru doğru çözüldü"}{" "}
          · %{max ? Math.round((100 * done) / max) : 0}
        </p>
        <div className="grid gap-2">
          {stats.progress.map((row) => (
            <Link
              href={row.slug === "ekonomi" ? "/" : "/harita/" + row.slug}
              key={row.slug}
              className="group block rounded-lg py-1.5"
            >
              <div className="mb-1.5 flex justify-between gap-2 text-sm">
                <span className="font-semibold group-hover:underline">
                  {row.title} ↗
                </span>
                <span className="tabular-nums">
                  {row[metric]} / {row[limit]}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700">
                <div
                  className="h-full rounded-full bg-teal-500"
                  style={{
                    width: (100 * row[metric]) / Math.max(1, row[limit]) + "%",
                  }}
                />
              </div>
            </Link>
          ))}
        </div>
        <p className="mt-4 text-xs opacity-80">
          Aynı {mode === "map" ? "yeri tekrar açmak" : "soruyu tekrar çözmek"}{" "}
          ilerleme oranını değiştirmez.
        </p>
      </article>
    </section>
  );
}
