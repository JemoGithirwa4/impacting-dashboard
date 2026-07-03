"use client";

import { useEffect, useState } from "react";
import { configure, getOptions, getTemplate, listTemplates } from "@/lib/api";

export default function ApiTestPage() {
  const [log, setLog] = useState<string[]>([]);

  useEffect(() => {
  async function run() {
    const lines: string[] = [];

    const list = await listTemplates();
    lines.push(`templates: ${list.total}`);

    const template = await getTemplate("malaria");
    lines.push(`template: ${template.title}`);

    const opts1 = await getOptions("malaria", { country: "kenya" });
    lines.push(
      `species (kenya): ${opts1.fields.species?.options?.slice(0, 5).join(", ")}…`
    );

    const mapConfig = await configure("malaria", {
      country: "kenya",
      species: ["gambiae complex", "arabiensis"],
    });
    lines.push(`configure layers: ${mapConfig.layers.length}`);

    setLog(lines);
  }

  run().catch((e) => setLog([String(e)]));
}, []);

  return (
    <main className="p-8">
      <h1 className="mb-4 text-xl font-semibold">API mock test</h1>
      <ul className="space-y-1 font-mono text-sm">
        {log.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </main>
  );
}