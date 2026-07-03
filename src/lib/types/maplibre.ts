export type MaplibreLayerType =
  | "circle"
  | "fill"
  | "line"
  | "symbol"
  | "heatmap"
  | "fill-extrusion"
  | "raster"
  | "hillshade";

export interface MaplibreConfig {
  layer_type?: MaplibreLayerType;
  source?: string | Record<string, unknown>; // string ID or full source spec (WMS)
  source_layer?: string;
  paint?: Record<string, unknown>;
  layout?: Record<string, unknown>;
  filter?: unknown[];
  layer_spec?: Record<string, unknown>;
}