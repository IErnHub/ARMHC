import type {
  GeoTopicData,
  GeoTopicSlug,
  GeoTopicSummary,
  TurkeyGeoData,
} from "./types";
import turkeyGeoJson from "@/data/turkey-geo.json";
import topicsIndexJson from "@/data/topics-index.json";
import ekonomiJson from "@/data/topic-ekonomi.json";
import daglarJson from "@/data/topic-daglar.json";
import akarsularJson from "@/data/topic-akarsular.json";
import gollerJson from "@/data/topic-goller.json";
import ovalarJson from "@/data/topic-ovalar.json";
import platolarJson from "@/data/topic-platolar.json";
import madenlerJson from "@/data/topic-madenler.json";
import enerjikaynJson from "@/data/topic-enerjikayn.json";
import ormanJson from "@/data/topic-orman.json";

import { mineralName, province } from "./centers";

// Share the mineral map's extraction points with the economy overview.
const economy = ekonomiJson as GeoTopicData;
const minerals = madenlerJson as GeoTopicData;
const economyItems = economy.items.map((item) => {
  const name = mineralName("ekonomi", item);
  if (!name) return item;
  const secondaryCities = minerals.items
    .filter((i) => i.category === name && province(i) !== province(item))
    .map((i) => ({ name: province(i), lat: i.lat, lon: i.lon }));
  return { ...item, secondaryCities };
});

const TOPICS_MAP: Record<GeoTopicSlug, GeoTopicData> = {
  ekonomi: { ...economy, items: economyItems },
  daglar: daglarJson as GeoTopicData,
  akarsular: akarsularJson as GeoTopicData,
  goller: gollerJson as GeoTopicData,
  ovalar: ovalarJson as GeoTopicData,
  platolar: platolarJson as GeoTopicData,
  madenler: madenlerJson as GeoTopicData,
  enerjikayn: enerjikaynJson as GeoTopicData,
  orman: ormanJson as GeoTopicData,
};

export const TURKEY_GEO = turkeyGeoJson as unknown as TurkeyGeoData;
export const TOPICS_INDEX = topicsIndexJson as GeoTopicSummary[];

export function isValidTopicSlug(slug: string): slug is GeoTopicSlug {
  return Object.prototype.hasOwnProperty.call(TOPICS_MAP, slug);
}

export function getTopicData(slug: GeoTopicSlug): GeoTopicData {
  return TOPICS_MAP[slug];
}

export function getAllTopicsData(): GeoTopicData[] {
  return TOPICS_INDEX.map((t) => TOPICS_MAP[t.slug]);
}
