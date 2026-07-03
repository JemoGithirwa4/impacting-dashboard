export type AedesCatalog = {
  species: string;
  disease: string;
  workspace: string;
  wmsBase: string;
  wmsVersion?: string;
  wmsFormat?: string;
  wmsSrs?: string;
  wmsTransparent?: boolean;
  countries: string[];
  datetimeRange: { min: string; max: string; step: string };
  viewCenterByCountry: Record<string, [number, number]>;
  layersByCountry: Record<
    string,
    { style: string; months: Record<string, string> }
  >;
};

export async function loadAedesCatalog(
  mockBase = "/data"
): Promise<AedesCatalog> {
  const res = await fetch(`${mockBase}/options/aedes-aegypti.catalog.json`);
  if (!res.ok) {
    throw new Error(`Failed to fetch aedes catalog: ${res.status}`);
  }
  return res.json() as Promise<AedesCatalog>;
}

export function buildWmsTileUrl(
  catalog: AedesCatalog,
  layerName: string
): string {
  // Important: MapLibre replaces `{bbox-epsg-3857}` at render time.
  // Do NOT percent-encode that placeholder; if you use URLSearchParams it will be encoded
  // to `%7Bbbox-epsg-3857%7D` and GeoServer will return an exception (not an image).
  const layers = encodeURIComponent(`${catalog.workspace}:${layerName}`);
  const wmsVersion = catalog.wmsVersion ?? "1.1.0";
  const wmsSrs = catalog.wmsSrs ?? "EPSG:3857";
  const wmsFormat = catalog.wmsFormat ?? "image/png";
  const transparent =
    catalog.wmsTransparent ??
    wmsFormat.toLowerCase().includes("png");

  return (
    `${catalog.wmsBase}` +
    `?service=WMS` +
    `&version=${encodeURIComponent(wmsVersion)}` +
    `&request=GetMap` +
    `&layers=${layers}` +
    `&styles=` +
    `&bbox={bbox-epsg-3857}` +
    `&width=256` +
    `&height=256` +
    `&srs=${encodeURIComponent(wmsSrs)}` +
    `&format=${encodeURIComponent(wmsFormat)}` +
    (transparent ? `&transparent=true` : "")
  );
}

export function monthKeyFromIso(iso: string): string {
  return iso.slice(0, 7);
}

export function resolveAedesLayer(
  catalog: AedesCatalog,
  country: string,
  monthIso: string
) {
  const entry = catalog.layersByCountry[country];
  if (!entry) throw new Error(`No Aedes layers for country: ${country}`);

  const month = monthKeyFromIso(monthIso);
  const layerName = entry.months[month];
  if (!layerName) throw new Error(`No layer for ${country} ${month}`);

  return {
    layerName,
    style: entry.style,
    tiles: [buildWmsTileUrl(catalog, layerName)],
  };
}

export function monthsBetween(minIso: string, maxIso: string): string[] {
  const out: string[] = [];
  const d = new Date(minIso);
  const end = new Date(maxIso);
  while (d <= end) {
    out.push(d.toISOString().slice(0, 7));
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  return out;
}

export function formatMonthLabel(period: string): string {
  const [year, month] = period.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleString("en", {
    month: "long",
    year: "numeric",
  });
}
