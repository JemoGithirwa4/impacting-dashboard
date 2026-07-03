import maplibregl, {
  type LayerSpecification,
  type Map as MaplibreMap,
  type SourceSpecification,
} from "maplibre-gl";

import {
  getQueryParamsFromConfig,
  layerKey,
  mergeMaplibreConfig,
  pickFilters,
  pickPrimaryAsset,
  searchStacItems,
} from "@/lib/api/stac-client";
import { loadAedesCatalog, resolveAedesLayer, type AedesCatalog } from "@/lib/data/aedes-wms";
import type { StacAsset } from "@/lib/api/stac-client";
import type {
  LayerReference,
  MapConfiguration,
  MaplibreConfig,
  MaplibreLayerType,
} from "@/lib/types";

const BASEMAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";
const WMS_CROSSFADE_MS = 1000;

interface WmsSlot {
  sourceId: string;
  layerId: string;
}

interface WmsCrossfadeState {
  slotA: WmsSlot;
  slotB: WmsSlot;
  active: "a" | "b";
  transitionToken: number;
  period: string | null;
}

export interface ImpactingMapOptions {
  style?: string;
}

interface ManagedLayer {
  key: string;
  sourceId: string;
  layerId: string;
  layerRef: LayerReference;
  collection: string;
  timeFilterable: boolean;
  countryFilter?: string;
}

export class ImpactingMap {
  private map: MaplibreMap;
  private managedLayers: ManagedLayer[] = [];
  private config: MapConfiguration | null = null;
  private currentPeriod: string | null = null;
  private currentYear: number | null = null;
  private speciesFilter: string[] = [];
  private aedesCatalog: AedesCatalog | null = null;
  private wmsCrossfade = new Map<string, WmsCrossfadeState>();

  constructor(container: HTMLElement, options: ImpactingMapOptions = {}) {
    this.map = new maplibregl.Map({
      container,
      style: options.style ?? BASEMAP_STYLE,
      center: [36.8, -1.3],
      zoom: 6,
    });

    this.map.addControl(new maplibregl.NavigationControl(), "top-right");
  }

  getMap(): MaplibreMap {
    return this.map;
  }

  private async getAedesCatalog(): Promise<AedesCatalog> {
    if (!this.aedesCatalog) {
      this.aedesCatalog = await loadAedesCatalog();
    }
    return this.aedesCatalog;
  }

  private beginWmsCrossfade(
    activeSlot: WmsSlot,
    inactiveSlot: WmsSlot,
    targetOpacity: number
  ): void {
    if (!this.map.getLayer(activeSlot.layerId)) {
      this.map.setPaintProperty(inactiveSlot.layerId, "raster-opacity", targetOpacity);
      return;
    }

    this.map.setPaintProperty(activeSlot.layerId, "raster-opacity-transition", {
      duration: WMS_CROSSFADE_MS,
      delay: 0,
    });
    this.map.setPaintProperty(inactiveSlot.layerId, "raster-opacity-transition", {
      duration: WMS_CROSSFADE_MS,
      delay: 0,
    });
    this.map.setPaintProperty(inactiveSlot.layerId, "raster-opacity", targetOpacity);
    this.map.setPaintProperty(activeSlot.layerId, "raster-opacity", 0);
  }

  private waitForSourceLoaded(sourceId: string, timeoutMs = 8000): Promise<void> {
    if (this.map.isSourceLoaded(sourceId)) return Promise.resolve();

    return new Promise((resolve) => {
      const onData = (event: maplibregl.MapSourceDataEvent) => {
        if (event.sourceId === sourceId && event.isSourceLoaded) {
          this.map.off("sourcedata", onData);
          resolve();
        }
      };

      this.map.on("sourcedata", onData);
      window.setTimeout(() => {
        this.map.off("sourcedata", onData);
        resolve();
      }, timeoutMs);
    });
  }

  private waitForLoad(): Promise<void> {
    if (this.map.loaded()) return Promise.resolve();
    return new Promise((resolve) => {
      this.map.once("load", () => resolve());
    });
  }

  async loadConfiguration(
    config: MapConfiguration,
    initialTime: string | null = null
  ): Promise<void> {
    await this.waitForLoad();
    this.config = config;
    this.clearLayers();

    const params = getQueryParamsFromConfig(config);
    const country = String(params.country ?? "");
    const species = params.species;
    if (Array.isArray(species) && species.length) {
      this.speciesFilter = species.map(String);
    } else {
      this.speciesFilter = [];
    }

    const sorted = [...config.layers].sort(
      (a, b) => (a.z_index ?? 0) - (b.z_index ?? 0)
    );

    const startTime =
      initialTime ?? config.time_config?.current ?? config.time_config?.range?.min;
    if (
      startTime &&
      (config.time_config?.step === "P1M" ||
        config.time_config?.field === "datetime")
    ) {
      this.currentPeriod = startTime.slice(0, 7);
    }

    for (let i = 0; i < sorted.length; i++) {
      const layerRef = sorted[i];
      const collection = layerRef.stac_ref.collection;
      if (!collection) continue;

      const key = layerKey(layerRef, i);
      const preconfiguredRaster = isPreconfiguredRasterLayer(layerRef);

      if (preconfiguredRaster) {
        const maplibre = mergeMaplibreConfig(undefined, layerRef.x_maplibre);
        const timeFilterable = isLayerTimeFilterable(collection, layerRef);

        try {
          await this.addDataLayer(
            key,
            layerRef,
            collection,
            "",
            maplibre,
            timeFilterable,
            country || undefined
          );
        } catch (err) {
          console.warn(`Skipped layer "${key}":`, err);
        }
        continue;
      }

      const filters = pickFilters(params, layerRef.filter_fields);
      const items = await searchStacItems(collection, filters);
      if (!items.length) continue;

      const asset = pickPrimaryAsset(items[0]);
      if (!asset?.href) continue;

      const maplibre = resolveMaplibreForAsset(asset, layerRef, collection);
      const timeFilterable = isLayerTimeFilterable(collection, layerRef);

      try {
        await this.addDataLayer(
          key,
          layerRef,
          collection,
          asset.href,
          maplibre,
          timeFilterable,
          country || undefined
        );
      } catch (err) {
        console.warn(`Skipped layer "${key}":`, err);
      }
    }

    this.applyViewConfig(config);

    if (startTime) this.setTime(startTime);
  }

  private applyViewConfig(config: MapConfiguration): void {
    const view = config.view_config;
    if (!view) return;

    if (view.min_zoom !== undefined || view.max_zoom !== undefined) {
      this.map.setMinZoom(view.min_zoom ?? 0);
      this.map.setMaxZoom(view.max_zoom ?? 24);
    }

    if (view.bounds) {
      const [west, south, east, north] = view.bounds;
      this.map.fitBounds(
        [
          [west, south],
          [east, north],
        ],
        {
          padding: view.fit_padding ?? 48,
          maxZoom: view.max_zoom ?? 14,
          bearing: view.bearing ?? 0,
          pitch: view.pitch ?? 0,
          duration: 0,
        }
      );
      return;
    }

    if (!view.center) return;

    const [lng, lat] = view.center;
    this.map.jumpTo({
      center: [lng, lat],
      zoom: view.zoom ?? this.map.getZoom(),
      bearing: view.bearing ?? 0,
      pitch: view.pitch ?? 0,
    });
  }

  private clearLayers(): void {
    for (const state of this.wmsCrossfade.values()) {
      for (const slot of [state.slotA, state.slotB]) {
        if (this.map.getLayer(slot.layerId)) this.map.removeLayer(slot.layerId);
        if (this.map.getSource(slot.sourceId)) this.map.removeSource(slot.sourceId);
      }
    }
    this.wmsCrossfade.clear();

    for (const { layerId, sourceId } of this.managedLayers) {
      if (this.map.getLayer(layerId)) this.map.removeLayer(layerId);
      if (this.map.getSource(sourceId)) this.map.removeSource(sourceId);
    }
    this.managedLayers = [];
  }

  private async addDataLayer(
    key: string,
    layerRef: LayerReference,
    collection: string,
    dataUrl: string,
    maplibre: MaplibreConfig,
    timeFilterable: boolean,
    countryFilter?: string
  ): Promise<void> {
    const sourceId = `source-${slugify(key)}`;
    const layerId = `layer-${slugify(key)}`;
    const layerType = maplibre.layer_type ?? "circle";

    let source: SourceSpecification;
    if (
      layerType === "raster" &&
      maplibre.source &&
      typeof maplibre.source === "object"
    ) {
      source = maplibre.source as SourceSpecification;
    } else {
      source = { type: "geojson", data: dataUrl };
    }

    if (this.map.getSource(sourceId)) this.map.removeSource(sourceId);
    this.map.addSource(sourceId, source);

    const paint: Record<string, unknown> = {
      ...(maplibre.paint ?? {}),
    };

    if (layerRef.opacity !== undefined) {
      if (layerType === "circle" && paint["circle-opacity"] === undefined) {
        paint["circle-opacity"] = layerRef.opacity;
      }
      if (layerType === "fill" && paint["fill-opacity"] === undefined) {
        paint["fill-opacity"] = layerRef.opacity;
      }
      if (layerType === "raster" && paint["raster-opacity"] === undefined) {
        paint["raster-opacity"] = layerRef.opacity;
      }
    }

    if (
      layerType === "raster" &&
      layerRef.x_dashboard?.wms_catalog === "aedes-aegypti"
    ) {
      paint["raster-opacity-transition"] = {
        duration: WMS_CROSSFADE_MS,
        delay: 0,
      };
    }

    const visibility = layerRef.visible === false ? "none" : "visible";

    const layerSpec = {
      id: layerId,
      type: layerType,
      source: sourceId,
      paint,
      layout: {
        visibility,
        ...maplibre.layout,
      },
      ...(maplibre.source_layer ? { "source-layer": maplibre.source_layer } : {}),
      ...(maplibre.filter ? { filter: maplibre.filter } : {}),
      ...(maplibre.layer_spec ?? {}),
    } as LayerSpecification;

    if (this.map.getLayer(layerId)) this.map.removeLayer(layerId);
    this.map.addLayer(layerSpec);

    this.managedLayers.push({
      key,
      sourceId,
      layerId,
      layerRef,
      collection,
      timeFilterable,
      countryFilter,
    });

    if (layerRef.x_dashboard?.wms_catalog === "aedes-aegypti") {
      this.wmsCrossfade.set(key, {
        slotA: { sourceId, layerId },
        slotB: { sourceId: `${sourceId}-b`, layerId: `${layerId}-b` },
        active: "a",
        transitionToken: 0,
        period: this.currentPeriod,
      });
    }

    this.applyFeatureFilters();
  }

  private targetRasterOpacity(layerRef: LayerReference): number {
    const paint = layerRef.x_maplibre?.paint;
    if (typeof paint?.["raster-opacity"] === "number") {
      return paint["raster-opacity"];
    }
    return layerRef.opacity ?? 0.85;
  }

  private addRasterLayer(
    layerId: string,
    sourceId: string,
    maplibre: MaplibreConfig,
    opacity: number,
    visible: boolean
  ): void {
    const layerType = maplibre.layer_type ?? "raster";
    const paint: Record<string, unknown> = {
      ...(maplibre.paint ?? {}),
      "raster-opacity": opacity,
      "raster-opacity-transition": {
        duration: WMS_CROSSFADE_MS,
        delay: 0,
      },
    };

    if (this.map.getLayer(layerId)) this.map.removeLayer(layerId);

    const layerSpec = {
      id: layerId,
      type: layerType,
      source: sourceId,
      paint,
      layout: {
        visibility: visible ? "visible" : "none",
        ...maplibre.layout,
      },
      ...(maplibre.source_layer ? { "source-layer": maplibre.source_layer } : {}),
      ...(maplibre.filter ? { filter: maplibre.filter } : {}),
      ...(maplibre.layer_spec ?? {}),
    } as LayerSpecification;

    this.map.addLayer(layerSpec);
  }

  private applyFeatureFilters(): void {
    const timeField = this.config?.time_config?.field ?? "period";

    for (const managed of this.managedLayers) {
      if (!this.map.getLayer(managed.layerId)) continue;

      const parts: unknown[] = ["all"];

      if (managed.countryFilter) {
        parts.push(["==", ["get", "country"], managed.countryFilter]);
      }

      if (managed.collection === "species-occurrence" && this.speciesFilter.length) {
        parts.push(["in", ["get", "species"], ["literal", this.speciesFilter]]);
      }

      if (managed.timeFilterable) {
        if (this.currentYear !== null) {
          if (timeField === "year_start" || timeField === "year") {
            parts.push(["==", ["get", timeField], this.currentYear]);
          } else if (timeField === "period") {
            parts.push([
              "==",
              ["slice", ["get", "period"], 0, 4],
              String(this.currentYear),
            ]);
          }
        } else if (this.currentPeriod) {
          parts.push(["==", ["get", "period"], this.currentPeriod]);
        }
      }

      this.map.setFilter(
        managed.layerId,
        parts.length > 1 ? (parts as maplibregl.FilterSpecification) : null
      );
    }
  }

  setLayerVisibility(key: string, visible: boolean): void {
    const managed = this.managedLayers.find((l) => l.key === key);
    if (!managed) return;

    const wmsState = this.wmsCrossfade.get(key);
    const layerIds = wmsState
      ? [wmsState.slotA.layerId, wmsState.slotB.layerId]
      : [managed.layerId];

    for (const layerId of layerIds) {
      if (!this.map.getLayer(layerId)) continue;
      this.map.setLayoutProperty(
        layerId,
        "visibility",
        visible ? "visible" : "none"
      );
    }

    managed.layerRef.visible = visible;
  }

  getLayerKeys(): string[] {
    return this.managedLayers.map((l) => l.key);
  }

  setTime(iso: string | null): void {
    if (!iso) return;
    const timeField = this.config?.time_config?.field ?? "period";
    const step = this.config?.time_config?.step;

    if (step === "P1M" || timeField === "datetime") {
      this.currentPeriod = iso.slice(0, 7);
      this.currentYear = null;
      void this.swapWmsLayersIfNeeded(this.currentPeriod);
      this.applyFeatureFilters();
      return;
    }

    if (timeField === "year_start" || timeField === "year" || timeField === "period") {
      this.currentYear = new Date(iso).getUTCFullYear();
      this.currentPeriod = null;
    } else {
      this.currentPeriod = iso.slice(0, 7);
      this.currentYear = null;
    }

    this.applyFeatureFilters();
  }

  private async swapWmsLayersIfNeeded(period: string): Promise<void> {
    const hasWms = this.managedLayers.some(
      (layer) => layer.layerRef.x_dashboard?.wms_catalog === "aedes-aegypti"
    );
    if (!hasWms) return;

    const catalog = await this.getAedesCatalog();

    for (const managed of this.managedLayers) {
      if (managed.layerRef.x_dashboard?.wms_catalog !== "aedes-aegypti") continue;
      const country = managed.countryFilter;
      if (!country) continue;

      let state = this.wmsCrossfade.get(managed.key);
      if (!state) {
        state = {
          slotA: { sourceId: managed.sourceId, layerId: managed.layerId },
          slotB: {
            sourceId: `${managed.sourceId}-b`,
            layerId: `${managed.layerId}-b`,
          },
          active: "a",
          transitionToken: 0,
          period: null,
        };
        this.wmsCrossfade.set(managed.key, state);
      }

      if (state.period === period) continue;

      let tiles: string[];
      try {
        ({ tiles } = resolveAedesLayer(catalog, country, `${period}-01`));
      } catch (err) {
        console.warn(`No WMS layer for ${country} ${period}:`, err);
        continue;
      }

      const maplibre = mergeMaplibreConfig(undefined, managed.layerRef.x_maplibre);
      const targetOpacity = this.targetRasterOpacity(managed.layerRef);
      const visible = managed.layerRef.visible !== false;
      const token = ++state.transitionToken;

      const activeSlot = state.active === "a" ? state.slotA : state.slotB;
      const inactiveSlot = state.active === "a" ? state.slotB : state.slotA;

      if (this.map.getLayer(inactiveSlot.layerId)) {
        this.map.removeLayer(inactiveSlot.layerId);
      }
      if (this.map.getSource(inactiveSlot.sourceId)) {
        this.map.removeSource(inactiveSlot.sourceId);
      }

      this.map.addSource(inactiveSlot.sourceId, {
        type: "raster",
        tiles,
        tileSize: 256,
      });

      this.addRasterLayer(
        inactiveSlot.layerId,
        inactiveSlot.sourceId,
        maplibre,
        0,
        visible
      );

      await this.waitForSourceLoaded(inactiveSlot.sourceId);
      if (token !== state.transitionToken) continue;

      this.beginWmsCrossfade(activeSlot, inactiveSlot, targetOpacity);
      if (token !== state.transitionToken) continue;

      state.active = state.active === "a" ? "b" : "a";
      state.period = period;

      const retiringSlot = activeSlot;
      window.setTimeout(() => {
        if (token !== state.transitionToken) return;
        if (this.map.getLayer(retiringSlot.layerId)) {
          this.map.removeLayer(retiringSlot.layerId);
        }
        if (this.map.getSource(retiringSlot.sourceId)) {
          this.map.removeSource(retiringSlot.sourceId);
        }
      }, WMS_CROSSFADE_MS + 80);
    }
  }

  destroy(): void {
    this.clearLayers();
    this.map.remove();
  }
}

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

/**
 * MapConfiguration may declare raster layers (future COG/WMS).
 * Mock STAC assets are GeoJSON — use geometry-appropriate layer types.
 */
function isPreconfiguredRasterLayer(layerRef: LayerReference): boolean {
  return (
    layerRef.x_maplibre?.layer_type === "raster" &&
    layerRef.x_maplibre.source !== undefined &&
    typeof layerRef.x_maplibre.source === "object"
  );
}

function isLayerTimeFilterable(collection: string, layerRef: LayerReference): boolean {
  if (layerRef.x_dashboard?.wms_catalog === "aedes-aegypti") return false;
  if (collection === "species-occurrence") return false;
  if (collection === "disease-risk-models") return true;
  if (collection === "country-boundaries") return false;
  return layerRef.x_dashboard?.time_filterable === true;
}

function resolveMaplibreForAsset(
  asset: StacAsset,
  layerRef: LayerReference,
  collection: string
): MaplibreConfig {
  const isGeoJson =
    asset.type?.includes("geo+json") || asset.href.endsWith(".geojson");

  if (!isGeoJson) {
    return mergeMaplibreConfig(asset.x_maplibre, layerRef.x_maplibre);
  }

  const base = asset.x_maplibre ?? defaultGeoJsonMaplibre(collection);
  const override = layerRef.x_maplibre ?? {};

  const layerType =
    override.layer_type === "raster" || override.layer_type === "heatmap"
      ? base.layer_type ?? "circle"
      : override.layer_type ?? base.layer_type ?? "circle";

  const mergedPaint = { ...base.paint, ...override.paint };

  return {
    ...base,
    ...override,
    layer_type: layerType,
    paint: paintForLayerType(mergedPaint, layerType),
    layout: {
      ...base.layout,
      ...override.layout,
    },
  };
}

function defaultGeoJsonMaplibre(collection: string): MaplibreConfig {
  if (collection === "disease-risk-models") {
    return {
      layer_type: "fill",
      paint: {
        "fill-color": [
          "interpolate",
          ["linear"],
          ["get", "risk_value"],
          0,
          "#1e4d3b",
          0.5,
          "#e8d07a",
          1,
          "#7b3f40",
        ],
        "fill-opacity": 0.45,
        "fill-outline-color": "#ffffff",
      },
    };
  }

  return { layer_type: "circle" };
}

/** Keep only paint keys valid for the resolved MapLibre layer type. */
function paintForLayerType(
  paint: Record<string, unknown> | undefined,
  layerType: MaplibreLayerType
): Record<string, unknown> | undefined {
  if (!paint) return undefined;

  const prefix = `${layerType}-`;
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(paint)) {
    if (key.startsWith(prefix)) {
      result[key] = value;
    }
  }

  // LayerReference may say raster while mock asset is GeoJSON — map opacity across types.
  const fallbackOpacity =
    paint["raster-opacity"] ?? paint["heatmap-opacity"];
  const opacityKey = `${layerType}-opacity`;
  if (fallbackOpacity !== undefined && result[opacityKey] === undefined) {
    result[opacityKey] = fallbackOpacity;
  }

  return Object.keys(result).length ? result : undefined;
}
