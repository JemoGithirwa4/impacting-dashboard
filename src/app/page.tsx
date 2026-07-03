"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { PageContainer } from "@/components/layout/page-container";
import { PageShell } from "@/components/layout/page-shell";
import { Input } from "@/components/ui/input";
import { listTemplates } from "@/lib/api";
import type { TemplateSummary } from "@/lib/types";

export default function HomePage() {
  const [search, setSearch] = useState("");
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listTemplates()
      .then((res) => setTemplates(res.templates))
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
    );
  }, [search, templates]);

  return (
    <PageShell>
      <PageContainer as="main" className="py-10">
        <div className="relative mb-8">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[1.125rem] -translate-y-1/2 text-black/50" />
          <Input
            type="search"
            placeholder="Search by dashboard name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 pl-10 text-base text-black placeholder:text-black/45 md:text-base"
          />
        </div>

        {loading && (
          <p className="text-sm text-muted-foreground">Loading dashboards…</p>
        )}

        {error && (
          <p className="text-sm text-destructive">{error}</p>
        )}

        {!loading && !error && search.trim() && filtered.length === 0 && (
          <p className="text-sm text-muted-foreground">No dashboards match your search.</p>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((template) => (
            <DashboardCard
              key={template.id}
              id={template.id}
              title={template.title}
              description={template.description}
            />
          ))}
        </div>
      </PageContainer>
    </PageShell>
  );
}
