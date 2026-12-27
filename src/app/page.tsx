import { MapWorkbench } from "@/components/MapWorkbench";
import { getTopicData, TOPICS_INDEX, TURKEY_GEO } from "@/lib/geo/topics-loader";

export default function HomePage() {
  const topic = getTopicData("ekonomi");

  return (
    <div>
      <MapWorkbench key={topic.slug} topics={TOPICS_INDEX} topic={topic} turkeyGeo={TURKEY_GEO} />
    </div>
  );
}
