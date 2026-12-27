import Link from "next/link";
import type { GeoTopicSlug, GeoTopicSummary } from "@/lib/geo/types";

interface TopicSwitcherProps {
  topics: GeoTopicSummary[];
  activeSlug: GeoTopicSlug;
}

const TOPIC_ICONS: Record<GeoTopicSlug, string> = {
  ekonomi: "🌾",
  daglar: "🏔️",
  akarsular: "🌊",
  goller: "💧",
  ovalar: "🏞️",
  platolar: "⛰️",
  madenler: "⛏️",
  enerjikayn: "⚡",
  orman: "🌲",
};

export function TopicSwitcher({ topics, activeSlug }: TopicSwitcherProps) {
  return (
    <div className="border-b border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70">
      <div className="mx-auto flex max-w-[1600px] items-center gap-1.5 overflow-x-auto px-4 py-2">
        <span className="shrink-0 pr-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Konular:
        </span>
        {topics.map((t) => {
          const isActive = t.slug === activeSlug;
          const href = t.slug === "ekonomi" ? "/" : `/harita/${t.slug}`;
          return (
            <Link
              key={t.slug}
              href={href}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                isActive
                  ? "border-emerald-500 bg-emerald-600 text-white shadow-sm"
                  : "border-slate-300 bg-white text-slate-700 hover:border-emerald-400 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-emerald-500 dark:hover:text-white"
              }`}
            >
              <span>{TOPIC_ICONS[t.slug]} {t.title}</span>
              <span
                className={`rounded px-1 text-[10px] ${
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300"
                }`}
              >
                {t.itemCount}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
