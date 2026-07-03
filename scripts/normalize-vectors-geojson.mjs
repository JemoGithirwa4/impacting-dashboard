/**
 * Normalize MAP-exported vectors GeoJSON for MapLibre (WGS84 + year field).
 * Run: node scripts/normalize-vectors-geojson.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INPUT = path.join(
  __dirname,
  "..",
  "public",
  "data",
  "stac",
  "assets",
  "vectors-kenya-cameroon-mozambique.geojson"
);

function webMercatorToWgs84(x, y) {
  const lon = (x / 20037508.34) * 180;
  const latRad = (y / 20037508.34) * Math.PI;
  const lat = (180 / Math.PI) * (2 * Math.atan(Math.exp(latRad)) - Math.PI / 2);
  return [lon, lat];
}

function looksLikeWebMercator(lon, lat) {
  return Math.abs(lon) > 180 || Math.abs(lat) > 90;
}

const raw = JSON.parse(fs.readFileSync(INPUT, "utf8"));
let converted = 0;

const features = raw.features.map((feature) => {
  const [x, y] = feature.geometry.coordinates;
  let coords = [x, y];

  if (looksLikeWebMercator(x, y)) {
    coords = webMercatorToWgs84(x, y);
    converted++;
  }

  const year = Number(feature.properties.year_start) || null;
  const country = String(feature.properties.country ?? "").toLowerCase();

  return {
    type: "Feature",
    properties: {
      ...feature.properties,
      country,
      year,
      year_start: year && year > 0 ? year : null,
      species_label: feature.properties.species,
      observation_type: "occurrence",
      data_source: "malaria_atlas_project",
    },
    geometry: {
      type: "Point",
      coordinates: coords,
    },
  };
});

const out = {
  type: "FeatureCollection",
  features,
};

fs.writeFileSync(INPUT, `${JSON.stringify(out)}\n`, "utf8");
console.log(`Normalized ${features.length} features (${converted} reprojected EPSG:3857 → WGS84)`);
