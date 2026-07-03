import type { QueryParams } from "@/lib/types";

export interface StacItemFeature {
  type: "Feature";
  stac_version: string;
  id: string;
  geometry: GeoJSON.Geometry;
  bbox?: number[];
  collection: string;
  datetime?: string;
  properties: Record<string, unknown>;
  assets: Record<
    string,
    {
      href: string;
      type?: string;
      roles?: string[];
      title?: string;
      x_maplibre?: Record<string, unknown>;
    }
  >;
  links?: Array<{ rel: string; href: string; type?: string }>;
}

export interface StacCollection {
  type: "Collection";
  stac_version: string;
  id: string;
  title: string;
  description?: string;
  license?: string;
  extent?: Record<string, unknown>;
  links?: Array<{ rel: string; href: string; type?: string }>;
}

function parseDatetimeRange(value: unknown): { start: Date; end: Date } | null {
  if (typeof value !== "string" || !value.includes("/")) return null;
  const [a, b] = value.split("/");
  const start = new Date(a);
  const end = new Date(b || a);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  return { start, end };
}

function itemTemporalRange(item: StacItemFeature): { start: Date; end: Date } | null {
  const dt = item.datetime ?? (item.properties.timestamp as string | undefined);
  if (!dt) return null;
  if (dt.includes("/")) {
    const [a, b] = dt.split("/");
    return { start: new Date(a), end: new Date(b || a) };
  }
  const d = new Date(dt);
  return { start: d, end: d };
}

function rangesOverlap(
  a: { start: Date; end: Date },
  b: { start: Date; end: Date }
): boolean {
  return a.start <= b.end && b.start <= a.end;
}

function normalizeList(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) return value.map(String);
  return String(value)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function filterStacItems(
  items: StacItemFeature[],
  params: {
    collections?: string[];
    country?: string;
    disease?: string;
    species?: string[];
    datetime?: string;
  }
): StacItemFeature[] {
  const collections = params.collections?.map((c) => c.toLowerCase()) ?? [];
  const country = params.country?.toLowerCase();
  const disease = params.disease?.toLowerCase();
  const species = params.species?.map((s) => s.toLowerCase()) ?? [];
  const datetimeRange = params.datetime
    ? parseDatetimeRange(params.datetime)
    : null;

  return items.filter((item) => {
    if (collections.length && !collections.includes(item.collection.toLowerCase())) {
      return false;
    }

    const props = item.properties;

    if (country) {
      const itemCountry = String(props.country ?? "").toLowerCase();
      if (itemCountry && itemCountry !== country) return false;
    }

    if (disease) {
      const itemDisease = props.disease;
      const diseases = Array.isArray(itemDisease)
        ? itemDisease.map(String)
        : itemDisease
          ? [String(itemDisease)]
          : [];
      if (diseases.length && !diseases.map((d) => d.toLowerCase()).includes(disease)) {
        return false;
      }
    }

    if (species.length) {
      const itemSpecies = (props.species as string[] | undefined) ?? [];
      const lower = itemSpecies.map((s) => s.toLowerCase());
      if (lower.length && !species.some((s) => lower.includes(s))) return false;
    }

    if (datetimeRange) {
      const itemRange = itemTemporalRange(item);
      if (itemRange && !rangesOverlap(itemRange, datetimeRange)) return false;
    }

    return true;
  });
}

export function buildSearchResponse(
  items: StacItemFeature[],
  selfHref: string
) {
  return {
    type: "FeatureCollection" as const,
    features: items,
    links: [{ rel: "self", href: selfHref, type: "application/json" }],
    timeStamp: new Date().toISOString(),
    pagination: {
      page: 1,
      pageSize: items.length,
      totalItems: items.length,
      totalPages: 1,
    },
  };
}

export function queryParamsToSearchFilters(
  searchParams: URLSearchParams
): {
  collections?: string[];
  country?: string;
  disease?: string;
  species?: string[];
  datetime?: string;
} {
  const collections = normalizeList(searchParams.get("collections"));
  return {
    collections: collections.length ? collections : undefined,
    country: searchParams.get("country") ?? undefined,
    disease: searchParams.get("disease") ?? undefined,
    species: normalizeList(searchParams.get("species")),
    datetime: searchParams.get("datetime") ?? undefined,
  };
}

export function filtersFromQueryParams(params: QueryParams): {
  collections?: string[];
  country?: string;
  disease?: string;
  species?: string[];
  datetime?: string;
} {
  return {
    country: params.country as string | undefined,
    disease: params.disease as string | undefined,
    species: normalizeList(params.species),
    datetime: params.datetime as string | undefined,
  };
}
