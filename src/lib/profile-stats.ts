import type { GeoTopicData } from "./geo/types";

type Daily = { day: string; xp: number; count: number };
type Entry = { topicSlug: string; itemId: string | null; actionType: string };
const dateKey = (date: Date) => date.toISOString().slice(0, 10);
export function activityWindow(now: Date) {
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - 27);
  return start;
}
export function profileStats(
  now: Date,
  daily: Daily[],
  entries: Entry[],
  topics: GeoTopicData[],
) {
  const byDate = new Map(daily.map((row) => [row.day, row]));
  const start = activityWindow(now);
  const days = Array.from({ length: 28 }, (_, i) => {
    const day = dateKey(new Date(+start + i * 86400000));
    return byDate.get(day) ?? { day, xp: 0, count: 0 };
  });
  const progress = topics.map((topic) => {
    const matching = entries.filter((entry) => entry.topicSlug === topic.slug);
    const keys = (type: string) =>
      new Set(
        matching.filter((e) => e.actionType === type).map((e) => e.itemId),
      );
    const explored = keys("EXPLORE_ITEM"),
      solved = keys("QUIZ_CORRECT");
    return {
      slug: topic.slug,
      title: topic.title,
      items: topic.items.length,
      discovered: topic.items.filter((i) => explored.has(i.id)).length,
      questions: topic.quizzes.length,
      correct: topic.quizzes.filter((q) => solved.has(q.id)).length,
    };
  });
  return { days, progress };
}
export type ProfileStats = ReturnType<typeof profileStats>;
