import type { MaplibreConfig } from "./maplibre";

export type LayerPurpose =
  | "basemap"
  | "focus"
  | "supplemental"
  | "overlay"
  | "reference";

export interface StacRef {
  collection?: string;
  item?: string;
}

export interface LayerReference {
  stac_ref: StacRef;
  filter_fields?: string[];
  visible?: boolean;
  z_index?: number;
  opacity?: number;
  purpose?: LayerPurpose;
  title?: string;
  description?: string;
  x_maplibre?: MaplibreConfig;
  x_deckgl?: Record<string, unknown>;
  x_dashboard?: Record<string, unknown>;
}

export interface TimeConfig {
  enabled?: boolean;
  field?: string;
  range?: {
    min?: string;
    max?: string;
  };
  step?: string;
  current?: string;
  animation?: boolean;
  speed?: number;
}

export interface ViewConfig {
  center?: [number, number]; // [longitude, latitude]
  /** [west, south, east, north] — initial view fits this extent when set */
  bounds?: [number, number, number, number];
  fit_padding?: number;
  zoom?: number;
  bearing?: number;
  pitch?: number;
  min_zoom?: number;
  max_zoom?: number;
}

export interface MapConfiguration {
  id: string;
  title: string;
  layers: LayerReference[];
  description?: string;
  time_config?: TimeConfig;
  view_config?: ViewConfig;
  template_id?: string;
  query_params?: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
}

/** Partial config on Template before user configures */
export interface DefaultConfiguration {
  view_config?: ViewConfig;
  layers?: LayerReference[];
  time_config?: TimeConfig;
}