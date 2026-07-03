/**
 * Minimal STAC catalog: species-occurrence vectors only.
 * Run: node scripts/generate-stac-demo.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const STAC_DIR = path.join(ROOT, "public", "data", "stac");

const VECTORS_ASSET = "/data/stac/assets/vectors-kenya-cameroon-mozambique.geojson";

const COUNTRIES = {
  kenya: {
    title: "Kenya",
    bbox: [33.95, -4.68, 41.89, 5.51],
    center: [36.8, -1.3],
    ring: [
      [33.95, -4.68],
      [41.89, -4.68],
      [41.89, 5.51],
      [33.95, 5.51],
      [33.95, -4.68],
    ],
  },
  cameroon: {
    title: "Cameroon",
    bbox: [8.5, 1.65, 16.2, 13.08],
    center: [12.4, 5.5],
    ring: [
      [8.5, 1.65],
      [16.2, 1.65],
      [16.2, 13.08],
      [8.5, 13.08],
      [8.5, 1.65],
    ],
  },
  mozambique: {
    title: "Mozambique",
    bbox: [30.21, -26.87, 40.84, -10.47],
    center: [35.5, -18.7],
    ring: [
      [30.21, -26.87],
      [40.84, -26.87],
      [40.84, -10.47],
      [30.21, -10.47],
      [30.21, -26.87],
    ],
  },
};

function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

const collections = [
  {
    type: "Collection",
    stac_version: "1.0.0",
    id: "species-occurrence",
    title: "Species Occurrence",
    description:
      "Vector occurrence survey points (Malaria Atlas Project) for Kenya, Cameroon, Mozambique.",
    license: "proprietary",
    extent: {
      spatial: { bbox: [[8.5, -26.87, 41.89, 13.08]] },
      temporal: { interval: [["1985-01-01T00:00:00Z", "2024-12-31T23:59:59Z"]] },
    },
    links: [
      {
        rel: "items",
        href: "/api/stac/search?collections=species-occurrence",
        type: "application/json",
      },
    ],
  },
];

writeJson(path.join(STAC_DIR, "collections.json"), {
  collections,
  links: [{ rel: "self", href: "/api/stac/collections", type: "application/json" }],
});

function itemLink(id) {
  return [
    {
      rel: "self",
      href: `/api/stac/collections/species-occurrence/items/${id}`,
      type: "application/json",
    },
    {
      rel: "collection",
      href: "/api/stac/collections/species-occurrence",
      type: "application/json",
    },
  ];
}

const maplibreStyle = {
  layer_type: "circle",
  paint: {
    "circle-radius": 5,
    "circle-color": [
      "match",
      ["get", "binary_presence"],
      "True",
      "#7b3f40",
      "#1e4d3b",
    ],
    "circle-opacity": 0.85,
    "circle-stroke-width": 1,
    "circle-stroke-color": "#ffffff",
  },
};

const items = Object.entries(COUNTRIES).map(([country, c]) => ({
  type: "Feature",
  stac_version: "1.0.0",
  id: `species-occurrence-${country}`,
  geometry: { type: "Polygon", coordinates: [c.ring] },
  bbox: c.bbox,
  collection: "species-occurrence",
  datetime: "1985-01-01T00:00:00Z/2024-12-31T23:59:59Z",
  properties: {
    country,
    timestamp: "2020-01-01T00:00:00Z",
  },
  assets: {
    data: {
      href: VECTORS_ASSET,
      type: "application/geo+json",
      roles: ["data"],
      title: `Vector occurrences — ${c.title}`,
      x_maplibre: maplibreStyle,
    },
  },
  links: itemLink(`species-occurrence-${country}`),
}));

writeJson(path.join(STAC_DIR, "items.json"), items);
console.log(`STAC catalog: 1 collection, ${items.length} items → ${VECTORS_ASSET}`);
