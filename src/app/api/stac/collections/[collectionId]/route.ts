import fs from "node:fs";
import path from "node:path";

import { NextResponse } from "next/server";

import type { StacCollection } from "@/lib/mock/stac-search";

export async function GET(
  _request: Request,
  context: { params: Promise<{ collectionId: string }> }
) {
  const { collectionId } = await context.params;
  const file = path.join(process.cwd(), "public", "data", "stac", "collections.json");
  const catalog = JSON.parse(fs.readFileSync(file, "utf8")) as {
    collections: StacCollection[];
  };

  const collection = catalog.collections.find((c) => c.id === collectionId);
  if (!collection) {
    return NextResponse.json({ error: "Collection not found" }, { status: 404 });
  }

  return NextResponse.json(collection);
}
