/**
 * Derive survey year bounds from vector GeoJSON into malaria.catalog.json.
 * Run: node scripts/build-malaria-catalog.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VECTORS = path.join(
  __dirname,
  "..",
  "public",
  "data",
  "stac",
  "assets",
  "vectors-kenya-cameroon-mozambique.geojson"
);
const CATALOG = path.join(
  __dirname,
  "..",
  "public",
  "data",
  "options",
  "malaria.catalog.json"
);

function updateSpan(map, key, year) {
  if (!Number.isFinite(year) || year <= 0) return;
  const current = map[key];
  if (!current) {
    map[key] = { min: year, max: year };
    return;
  }
  current.min = Math.min(current.min, year);
  current.max = Math.max(current.max, year);
}

const geojson = JSON.parse(fs.readFileSync(VECTORS, "utf8"));
const yearRangeByCountry = {};
const yearRangeByCountrySpecies = {};
const speciesByCountry = {};
const boundsByCountry = {};
const globalYears = [];

function extendBounds(country, lon, lat) {
  const box = boundsByCountry[country];
  if (!box) {
    boundsByCountry[country] = { west: lon, south: lat, east: lon, north: lat };
    return;
  }
  box.west = Math.min(box.west, lon);
  box.south = Math.min(box.south, lat);
  box.east = Math.max(box.east, lon);
  box.north = Math.max(box.north, lat);
}

for (const feature of geojson.features) {
  const props = feature.properties ?? {};
  const country = String(props.country ?? "").toLowerCase();
  const species = String(props.species ?? "").trim();
  const year = Number(props.year_start ?? props.year);
  const [lon, lat] = feature.geometry?.coordinates ?? [];

  if (country && Number.isFinite(lon) && Number.isFinite(lat)) {
    extendBounds(country, lon, lat);
  }

  if (country) {
    if (!speciesByCountry[country]) speciesByCountry[country] = new Set();
    if (species) speciesByCountry[country].add(species);
  }

  if (!Number.isFinite(year) || year <= 0) continue;

  globalYears.push(year);
  if (country) {
    updateSpan(yearRangeByCountry, country, year);
    if (species) {
      if (!yearRangeByCountrySpecies[country]) yearRangeByCountrySpecies[country] = {};
      updateSpan(yearRangeByCountrySpecies[country], species, year);
    }
  }
}

const yearRange = {
  min: Math.min(...globalYears),
  max: Math.max(...globalYears),
};

const catalog = JSON.parse(fs.readFileSync(CATALOG, "utf8"));
const countries = Object.keys(yearRangeByCountry).sort();

catalog.countries = countries;
catalog.speciesByCountry = Object.fromEntries(
  Object.entries(speciesByCountry).map(([country, set]) => [
    country,
    [...set].sort((a, b) => a.localeCompare(b)),
  ])
);
catalog.yearRange = yearRange;
catalog.yearRangeByCountry = yearRangeByCountry;
catalog.yearRangeByCountrySpecies = yearRangeByCountrySpecies;
catalog.datetimeRange = {
  min: `${yearRange.min}-01-01`,
  max: `${yearRange.max}-12-31`,
  step: "P1Y",
};
catalog.viewBoundsByCountry = Object.fromEntries(
  Object.entries(boundsByCountry).map(([country, box]) => [
    country,
    [box.west, box.south, box.east, box.north],
  ])
);
catalog.viewCenterByCountry = Object.fromEntries(
  Object.entries(boundsByCountry).map(([country, box]) => [
    country,
    [(box.west + box.east) / 2, (box.south + box.north) / 2],
  ])
);

fs.writeFileSync(CATALOG, `${JSON.stringify(catalog, null, 2)}\n`, "utf8");

console.log(`Updated ${path.basename(CATALOG)}`);
console.log(`  Global years: ${yearRange.min}–${yearRange.max}`);
for (const country of countries) {
  const span = yearRangeByCountry[country];
  const bounds = catalog.viewBoundsByCountry[country];
  console.log(
    `  ${country}: years ${span.min}–${span.max}, bounds [${bounds.map((n) => n.toFixed(2)).join(", ")}]`
  );
}
