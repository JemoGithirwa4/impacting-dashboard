import type { MaplibreConfig } from "@/lib/types";

import type { LayerReference, MapConfiguration, QueryParams } from "@/lib/types";



import { filtersFromQueryParams } from "@/lib/mock/stac-search";

import { API_CONFIG } from "./config";



export interface StacAsset {

  href: string;

  type?: string;

  roles?: string[];

  x_maplibre?: MaplibreConfig;

}



export interface StacMockItem {

  id: string;

  properties?: Record<string, unknown>;

  assets: Record<string, StacAsset>;

}



interface StacSearchApiResponse {

  type: string;

  features: Array<{

    id?: string;

    properties?: Record<string, unknown>;

    assets: Record<string, StacAsset>;

  }>;

}



/** GET /api/stac/search?collections=...&country=...&datetime=... */

export async function searchStacItems(

  collection: string,

  filters: QueryParams = {}

): Promise<StacMockItem[]> {

  const params = new URLSearchParams();

  params.set("collections", collection);



  const mapped = filtersFromQueryParams(filters);

  if (mapped.country) params.set("country", mapped.country);

  if (mapped.disease) params.set("disease", mapped.disease);

  if (mapped.datetime) params.set("datetime", mapped.datetime);

  if (mapped.species?.length) params.set("species", mapped.species.join(","));



  const url = `${API_CONFIG.apiBase}/stac/search?${params.toString()}`;



  const res = await fetch(url);

  if (!res.ok) {

    throw new Error(`STAC search failed (${res.status}): ${url}`);

  }



  const data = (await res.json()) as StacSearchApiResponse;



  return (data.features ?? []).map((f, i) => ({

    id: f.id ?? `${collection}-${i}`,

    properties: f.properties,

    assets: f.assets,

  }));

}



export function pickPrimaryAsset(item: StacMockItem): StacAsset | null {

  const entries = Object.values(item.assets);

  const dataAsset =

    entries.find((a) => a.roles?.includes("data")) ?? entries[0];

  return dataAsset ?? null;

}



export function mergeMaplibreConfig(

  assetConfig?: MaplibreConfig,

  layerOverride?: MaplibreConfig

): MaplibreConfig {

  return {

    ...assetConfig,

    ...layerOverride,

    paint: { ...assetConfig?.paint, ...layerOverride?.paint },

    layout: { ...assetConfig?.layout, ...layerOverride?.layout },

  };

}



export function layerKey(layer: LayerReference, index: number): string {

  return (

    layer.title ??

    layer.stac_ref.collection ??

    layer.stac_ref.item ??

    `layer-${index}`

  );

}



export function pickFilters(

  params: QueryParams,

  filterFields?: string[]

): QueryParams {

  if (!filterFields?.length) return {};

  return Object.fromEntries(

    filterFields

      .filter((k) => params[k] !== undefined)

      .map((k) => [k, params[k]])

  );

}



export function getQueryParamsFromConfig(config: MapConfiguration): QueryParams {

  return config.query_params ?? {};

}


