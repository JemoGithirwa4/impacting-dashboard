import fs from "node:fs";
import path from "node:path";

import { NextResponse } from "next/server";

import type { StacCollection } from "@/lib/mock/stac-search";

function loadCatalog() {
  const file = path.join(process.cwd(), "public", "data", "stac", "collections.json");
  return JSON.parse(fs.readFileSync(file, "utf8")) as {
    collections: StacCollection[];
    links: Array<{ rel: string; href: string; type?: string }>;
  };
}

export async function GET() {
  return NextResponse.json(loadCatalog());
}
