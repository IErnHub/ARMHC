import { MapWorkbench } from "@/components/MapWorkbench";
import { TopicSwitcher } from "@/components/TopicSwitcher";
import { getTopicData, TOPICS_INDEX, TURKEY_GEO } from "@/lib/geo/topics-loader";

export default function HomePage() {
  const topic = getTopicData("ekonomi");

  return (
    <div>
      <TopicSwitcher topics={TOPICS_INDEX} activeSlug="ekonomi" />
      <MapWorkbench topic={topic} turkeyGeo={TURKEY_GEO} />
    </div>
  );
}
