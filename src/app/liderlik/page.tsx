"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Period, Standing } from "@/lib/leaderboard";
type Board = {
  range: Period;
  source: string;
  rows: Standing[];
  mine: Standing | null;
  signedIn: boolean;
};
const medals = ["#ffd471", "#d8e5f2", "#eda879"];
function Podium({ rows }: { rows: Standing[] }) {
  return (
    <section
      aria-label="İlk üç"
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#082032] via-[#0d3845] to-[#006044] px-3 pt-6 text-white shadow-lg sm:px-10"
    >
      <div className="text-center text-xs font-bold tracking-[.25em] text-teal-200">
        ATLAS · KÜRSÜ
      </div>
      <div className="mx-auto mt-5 flex max-w-xl items-end justify-center gap-1.5 sm:gap-4">
        {rows.slice(0, 3).map((r, i) => (
          <article
            key={r.rank}
            style={{ order: rows.length === 3 ? [2, 1, 3][i] : i }}
            className="min-w-0 flex-1 text-center"
          >
            <div
              className="mx-auto grid size-12 place-items-center rounded-full border-4 bg-[#0b2936] text-xl font-black shadow-xl sm:size-16"
              style={{ borderColor: medals[i], color: medals[i] }}
            >
              {r.name.trim()[0]?.toLocaleUpperCase("tr-TR")}
            </div>
            <h2
              className="mt-2 truncate text-sm font-bold sm:text-base"
              title={r.name}
            >
              {r.name}
            </h2>
            <p className="my-2 wrap-anywhere text-xs font-semibold tabular-nums text-teal-100 sm:text-base">
              {r.xp.toLocaleString("tr-TR")} XP
            </p>
            <div
              className="rounded-t-xl border-t-4 bg-gradient-to-b from-white/20 to-white/5 pt-2 text-3xl font-black"
              style={{
                borderColor: medals[i],
                color: medals[i],
                height: [98, 72, 54][i],
              }}
            >
              {r.rank}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
export default function LeaderboardPage() {
  const [range, setRange] = useState<Period>("weekly");
  const [data, setData] = useState<Board | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/leaderboard?range=" + range, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((board) => {
        if (!controller.signal.aborted) setData(board);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [range, retry]);
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black tracking-tight">Liderlik tablosu</h1>
        <div className="flex rounded-xl border border-slate-400/30 p-1">
          {(["weekly", "all"] as const).map((key) => (
            <button
              key={key}
              aria-pressed={range === key}
              onClick={() => {
                if (key !== range) {
                  setFailed(false);
                  setData(null);
                  setRange(key);
                }
              }}
              className="min-h-11 cursor-pointer rounded-lg px-4 text-sm font-bold aria-pressed:bg-emerald-700 aria-pressed:text-white"
            >
              {key === "weekly" ? "Haftalık" : "Tüm zamanlar"}
            </button>
          ))}
        </div>
      </header>
      {failed ? (
        <p role="alert">
          Sıralama yüklenemedi.{" "}
          <button
            className="underline"
            onClick={() => {
              setFailed(false);
              setRetry((n) => n + 1);
            }}
          >
            Tekrar dene
          </button>
        </p>
      ) : !data ? (
        <p role="status">Sıralama yükleniyor…</p>
      ) : (
        <>
          {data.source === "preview" && <p>Örnek veriler gösteriliyor.</p>}
          {data.rows.length > 0 ? (
            <Podium rows={data.rows} />
          ) : (
            <p>Bu dönemde henüz etkinlik yok.</p>
          )}
          <aside className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-teal-500/40 bg-teal-500/10 p-4 text-sm">
            {data.mine ? (
              <>
                <strong>Senin sıran · {data.mine.rank}.</strong>
                <span>{data.mine.xp.toLocaleString("tr-TR")} XP</span>
              </>
            ) : data.signedIn ? (
              <Link href="/">
                Bu dönemde sıralamaya girmek için haritada çalış →
              </Link>
            ) : (
              <Link href="/giris">Kendi sıranı görmek için giriş yap →</Link>
            )}
          </aside>
          {data.rows.length > 0 && (
            <section>
              <h2 className="mb-2 font-bold">
                {range === "weekly" ? "Son 7 gün" : "Tüm zamanlar"} · İlk 25
              </h2>
              <ol className="divide-y divide-slate-400/20 overflow-hidden rounded-2xl border border-slate-400/25 bg-white dark:bg-[#102c3c]">
                {data.rows.map((r) => (
                  <li
                    key={r.rank}
                    className={`grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2 px-3 py-3 text-sm sm:px-5 ${r.me ? "bg-teal-500/15" : ""}`}
                  >
                    <span className="font-bold tabular-nums">{r.rank}.</span>
                    <div className="min-w-0">
                      <strong className="[overflow-wrap:anywhere]">
                        {r.name}
                        {r.me ? " (Sen)" : ""}
                      </strong>
                      <div className="mt-1 text-xs opacity-80">
                        Seviye {r.level.level} · {r.streakDays} gün seri ·{" "}
                        {r.badgesCount} rozet
                      </div>
                    </div>
                    <strong className="text-right tabular-nums text-emerald-800 dark:text-teal-300">
                      {r.xp.toLocaleString("tr-TR")} XP
                    </strong>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <p className="text-xs opacity-75">
            Yalnızca XP kazananlar listelenir. Eşit puanda önce kaydolan öne
            geçer. Seviye ve rozetler toplam ilerlemeyi gösterir.
          </p>
        </>
      )}
    </div>
  );
}
