import { API_CONFIG } from "./config";

import {
  loadAedesCatalog,
  resolveAedesLayer,
} from "@/lib/data/aedes-wms";

import type {
  ConfigureResponse,
  QueryOptions,
  QueryParams,
  Template,
  TemplateListResponse,
} from "@/lib/types";

const WIRED_TEMPLATE_IDS = new Set(["malaria", "dengue"]);

type MalariaCatalog = {
  disease: string;
  countries: string[];
  speciesByCountry: Record<string, string[]>;
  viewCenterByCountry?: Record<string, [number, number]>;
  viewBoundsByCountry?: Record<string, [number, number, number, number]>;
};

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Failed to fetch ${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

async function loadMalariaCatalog(): Promise<MalariaCatalog> {
  return fetchJson(`${API_CONFIG.mockBase}/options/malaria.catalog.json`);
}

function parseDatetimeRange(value: unknown): { min: string; max: string } | null {
  if (typeof value !== "string" || !value.includes("/")) return null;
  const [min, max] = value.split("/");
  return { min, max };
}

export async function listTemplates(): Promise<TemplateListResponse> {
  if (API_CONFIG.useMock) {
    return fetchJson(`${API_CONFIG.mockBase}/templates.json`);
  }
  return fetchJson(`${API_CONFIG.apiBase}/dashboard/templates`);
}

export async function getTemplate(templateId: string): Promise<Template> {
  if (API_CONFIG.useMock) {
    return fetchJson(`${API_CONFIG.mockBase}/templates/${templateId}.json`);
  }
  return fetchJson(`${API_CONFIG.apiBase}/dashboard/templates/${templateId}`);
}

export async function getOptions(
  templateId: string,
  params: QueryParams = {}
): Promise<QueryOptions> {
  if (!API_CONFIG.useMock) {
    const qs = new URLSearchParams(
      Object.entries(params).flatMap(([k, v]) =>
        Array.isArray(v) ? v.map((item) => [k, String(item)]) : [[k, String(v)]]
      )
    ).toString();
    return fetchJson(
      `${API_CONFIG.apiBase}/dashboard/templates/${templateId}/options?${qs}`
    );
  }

  if (templateId === "dengue") {
    const catalog = await loadAedesCatalog(API_CONFIG.mockBase);
    return {
      context: { ...params, disease: "dengue", species: ["ae_aegypti"] },
      fields: {
        country: { type: "enum", options: catalog.countries },
        datetime: {
          type: "date-range",
          range: catalog.datetimeRange,
        },
      },
    };
  }

  if (templateId === "malaria") {
    const catalog = await loadMalariaCatalog();
    const country = params.country as string | undefined;

    const fields: QueryOptions["fields"] = {
      country: { type: "enum", options: catalog.countries },
    };

    if (country) {
      fields.species = {
        type: "enum",
        options: catalog.speciesByCountry[country] ?? [],
      };
    }

    return { context: { ...params, disease: "malaria" }, fields };
  }

  throw new Error(`Mock options not implemented for: ${templateId}`);
}

async function configureDengue(params: QueryParams): Promise<ConfigureResponse> {
  const catalog = await loadAedesCatalog(API_CONFIG.mockBase);
  const base = await fetchJson<ConfigureResponse>(
    `${API_CONFIG.mockBase}/configure/dengue.json`
  );

  const country = String(params.country ?? "kenya");
  const datetime =
    parseDatetimeRange(params.datetime) ?? catalog.datetimeRange;
  const currentMonth = datetime.min;
  const { tiles } = resolveAedesLayer(catalog, country, currentMonth);
  const center = catalog.viewCenterByCountry[country] ?? base.view_config?.center;

  return {
    ...base,
    template_id: "dengue",
    query_params: {
      country,
      disease: "dengue",
      species: ["ae_aegypti"],
      datetime: `${datetime.min}/${datetime.max}`,
    },
    title: `Aedes aegypti — ${country.charAt(0).toUpperCase()}${country.slice(1)}`,
    view_config: {
      ...base.view_config,
      center,
    },
    time_config: {
      enabled: true,
      field: "datetime",
      step: "P1M",
      range: {
        min: `${datetime.min}T00:00:00Z`,
        max: `${datetime.max}T00:00:00Z`,
      },
      current: `${currentMonth}T00:00:00Z`,
    },
    layers: base.layers.map((layer) => ({
      ...layer,
      x_maplibre: {
        ...layer.x_maplibre,
        layer_type: "raster",
        source: {
          type: "raster",
          tiles,
          tileSize: 256,
        },
      },
      x_dashboard: {
        ...layer.x_dashboard,
        wms_catalog: "aedes-aegypti",
      },
    })),
    id: `dengue-${country}-${Date.now()}`,
  };
}

async function configureMalaria(
  templateId: string,
  params: QueryParams
): Promise<ConfigureResponse> {
  const config = await fetchJson<ConfigureResponse>(
    `${API_CONFIG.mockBase}/configure/${templateId}.json`
  );
  const catalog = await loadMalariaCatalog();

  const country = String(params.country ?? "kenya");
  const bounds = catalog.viewBoundsByCountry?.[country];
  const center = bounds
    ? ([(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2] as [
        number,
        number,
      ])
    : (catalog.viewCenterByCountry?.[country] ?? config.view_config?.center);

  const timeConfig = config.time_config
    ? {
        ...config.time_config,
        current:
          config.time_config.current ??
          config.time_config.range?.min ??
          "2023-01-01T00:00:00Z",
      }
    : undefined;

  const species = params.species;
  const speciesLabel =
    Array.isArray(species) && species.length
      ? ` · ${species.length} species`
      : "";

  return {
    ...config,
    query_params: { ...params, disease: "malaria" },
    template_id: templateId,
    title: `Malaria — ${country.charAt(0).toUpperCase()}${country.slice(1)}${speciesLabel}`,
    view_config: {
      ...config.view_config,
      center,
      ...(bounds ? { bounds, fit_padding: 56 } : {}),
    },
    time_config: timeConfig,
    id: `${templateId}-${country}-${Date.now()}`,
  };
}

export async function configure(
  templateId: string,
  params: QueryParams
): Promise<ConfigureResponse> {
  if (!API_CONFIG.useMock) {
    const res = await fetch(
      `${API_CONFIG.apiBase}/dashboard/templates/${templateId}/configure`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      }
    );
    if (!res.ok) throw new Error(`Configure failed: ${res.status}`);
    return res.json();
  }

  if (!WIRED_TEMPLATE_IDS.has(templateId)) {
    throw new Error(`Mock configure not implemented for: ${templateId}`);
  }

  if (templateId === "dengue") {
    return configureDengue(params);
  }

  return configureMalaria(templateId, params);
}
