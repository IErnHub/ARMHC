import type {
  GeoItem,
  GeoTopicSlug,
  ProductionLeader,
  SecondaryCity,
} from "./types";

export type Center = SecondaryCity & { itemId?: string; facility?: boolean };

const economicMinerals = new Set([
  "Bor",
  "Mermer",
  "Fosfat",
  "Demir",
  "Bakır",
  "Krom",
  "Boksit",
]);

export function mineralName(topic: GeoTopicSlug, item: GeoItem) {
  if (topic === "madenler") return item.category;
  return topic === "ekonomi" && economicMinerals.has(item.name)
    ? item.name
    : undefined;
}

export function province(item: GeoItem) {
  return item.locationText.split(/ \(|,| & /)[0].trim();
}

// Additional examples at province level, not a ranking of operating mines.
const otherDeposits: Record<string, SecondaryCity[]> = {
  Krom: [
    { name: "Denizli", lon: 29.35, lat: 37.42 },
    { name: "Eskişehir", lon: 31.49, lat: 39.87 },
    { name: "Sivas", lon: 37.02, lat: 39.75 },
    { name: "Kayseri", lon: 35.48, lat: 38.73 },
  ],
  Demir: [
    { name: "Bingöl", lon: 40.5, lat: 38.89 },
    { name: "Ankara", lon: 32.85, lat: 39.93 },
  ],
  Bakır: [
    { name: "Siirt", lon: 42.15, lat: 38.08 },
    { name: "Sivas", lon: 37.02, lat: 39.75 },
    { name: "Malatya", lon: 38.31, lat: 38.35 },
  ],
  Mermer: [
    { name: "Muğla", lon: 28.36, lat: 37.22 },
    { name: "Bilecik", lon: 29.98, lat: 40.14 },
    { name: "Elazığ", lon: 39.22, lat: 38.67 },
  ],
  Bor: [{ name: "Bursa", lon: 28.54, lat: 39.94 }],
  Boksit: [{ name: "Antalya", lon: 31.77, lat: 37.05 }],
  Fosfat: [
    { name: "Adıyaman", lon: 38.28, lat: 37.76 },
    { name: "Bingöl", lon: 40.5, lat: 38.89 },
    { name: "Şanlıurfa", lon: 38.79, lat: 37.16 },
    { name: "Bitlis", lon: 42.11, lat: 38.4 },
  ],
  Manganez: [
    { name: "Adana", lon: 35.32, lat: 37 },
    { name: "Burdur", lon: 30.29, lat: 37.72 },
    { name: "Balıkesir", lon: 27.88, lat: 39.65 },
    { name: "Kastamonu", lon: 33.78, lat: 41.38 },
    { name: "Sivas", lon: 37.02, lat: 39.75 },
  ],
  Tuz: [
    { name: "Çankırı", lon: 33.62, lat: 40.6 },
    { name: "Nevşehir", lon: 34.62, lat: 38.74 },
    { name: "Yozgat", lon: 34.47, lat: 39.64 },
    { name: "Iğdır", lon: 43.65, lat: 40.04 },
  ],
};

export function relatedCenters(
  topic: GeoTopicSlug,
  item: GeoItem,
  catalog: GeoItem[],
  leader?: ProductionLeader,
): Center[] {
  const mineral = mineralName(topic, item);
  if (mineral) {
    const city = province(item);
    const byProvince = new Map<string, Center>();
    const sites =
      topic === "madenler"
        ? catalog
            .filter((i) => i.category === mineral)
            .map((i) => ({
              name: province(i),
              itemId: i.id,
              lat: i.lat,
              lon: i.lon,
            }))
        : (item.secondaryCities ?? []);
    for (const site of [...sites, ...(otherDeposits[mineral] ?? [])]) {
      if (site.name !== city && !byProvince.has(site.name))
        byProvince.set(site.name, site);
    }
    return [...byProvince.values()];
  }
  if (topic === "enerjikayn" && item.secondaryPoint) {
    const point = item.secondaryPoint;
    return [{ ...point, name: point.name.split(/ & | \(/)[0], facility: true }];
  }
  // A multi-product card's shared list cannot establish which crop each city grows.
  if (topic !== "ekonomi" || item.leaders?.length !== 1) return [];
  return (item.secondaryCities ?? []).filter(
    (c) => !c.name.includes("&") && !c.name.startsWith(leader?.city ?? "—"),
  );
}
