import fs from "node:fs";
import path from "node:path";

import { NextResponse } from "next/server";

import {
  buildSearchResponse,
  filterStacItems,
  queryParamsToSearchFilters,
  type StacItemFeature,
} from "@/lib/mock/stac-search";

function loadItems(): StacItemFeature[] {
  const file = path.join(process.cwd(), "public", "data", "stac", "items.json");
  return JSON.parse(fs.readFileSync(file, "utf8")) as StacItemFeature[];
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const filters = queryParamsToSearchFilters(url.searchParams);
  const items = filterStacItems(loadItems(), filters);

  return NextResponse.json(
    buildSearchResponse(items, `${url.pathname}${url.search}`)
  );
}
