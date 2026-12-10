import { notFound } from "next/navigation";
import { MapWorkbench } from "@/components/MapWorkbench";
import { TopicSwitcher } from "@/components/TopicSwitcher";
import {
  getTopicData,
  isValidTopicSlug,
  TOPICS_INDEX,
  TURKEY_GEO,
} from "@/lib/geo/topics-loader";

export function generateStaticParams() {
  return TOPICS_INDEX.map((t) => ({ slug: t.slug }));
}

export default async function TopicMapPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  if (!isValidTopicSlug(slug)) {
    notFound();
  }

  const topic = getTopicData(slug);

  return (
    <div>
      <TopicSwitcher topics={TOPICS_INDEX} activeSlug={slug} />
      <MapWorkbench topic={topic} turkeyGeo={TURKEY_GEO} />
    </div>
  );
}
