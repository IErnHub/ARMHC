import type { GeoTopicSlug, GeoTopicSummary } from "@/lib/geo/types";
import { useRouter } from "next/navigation";

interface TopicSwitcherProps {
  topics: GeoTopicSummary[];
  activeSlug: GeoTopicSlug;
}

export function TopicSwitcher({ topics, activeSlug }: TopicSwitcherProps) {
  const router = useRouter();
  return (
    <select className="atlas-topic" aria-label="Coğrafya konusu" value={activeSlug}
      onChange={event => {
        const slug = event.target.value;
        router.push(slug === "ekonomi" ? "/" : `/harita/${slug}`);
      }}>
      {topics.map(topic => <option key={topic.slug} value={topic.slug}>{topic.title}</option>)}
    </select>
  );
}
