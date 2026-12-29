import type {
  GeoItem,
  GeoTopicSlug,
  ProductionLeader,
  SecondaryCity,
} from "./types";

export type Center = SecondaryCity & { itemId?: string; facility?: boolean };

export function relatedCenters(
  topic: GeoTopicSlug,
  item: GeoItem,
  catalog: GeoItem[],
  leader?: ProductionLeader,
): Center[] {
  if (topic === "madenler" || item.id === "demir_bakir") {
    // Mixed catalog categories (e.g. Asbest & Antimon) do not describe one mineral.
    if (item.id === "demir_bakir" || item.category === "Demir") {
      return [
        { itemId: "demir_divrigi", name: "Sivas", lon: 38.11, lat: 39.37 },
        { itemId: "demir_hekimhan", name: "Malatya", lon: 37.93, lat: 38.81 },
        { itemId: "demir_adana_feke", name: "Adana", lon: 35.91, lat: 37.82 },
        {
          itemId: "demir_eymir_camdagi",
          name: "Balıkesir",
          lon: 27.12,
          lat: 39.58,
        },
        { name: "Kayseri", lon: 35.36, lat: 38.1 },
        { name: "İzmir", lon: 27.36, lat: 38.16 },
        { name: "Sakarya", lon: 30.75, lat: 41.0 },
      ].filter(
        (c) =>
          c.itemId !== item.id &&
          !(item.id === "demir_bakir" && c.name === "Sivas"),
      );
    }
    if (item.category.includes("&")) return [];
    return catalog
      .filter((i) => i.category === item.category && i.id !== item.id)
      .map((i) => ({
        itemId: i.id,
        name: i.locationText.split(" (")[0],
        lat: i.lat,
        lon: i.lon,
      }));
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
