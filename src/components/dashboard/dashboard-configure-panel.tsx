"use client";

import { useEffect, useState } from "react";
import { useSetAtom } from "jotai";

import { DashboardConfigureForm } from "@/components/dashboard/dashboard-configure-form";
import { getOptions, getTemplate } from "@/lib/api";
import type { Template } from "@/lib/types";
import {
  queryOptionsAtom,
  queryParamsAtom,
  selectedTemplateIdAtom,
  templateAtom,
} from "@/state";

interface DashboardConfigurePanelProps {
  templateId: string;
}

export function DashboardConfigurePanel({
  templateId,
}: DashboardConfigurePanelProps) {
  const [template, setTemplate] = useState<Template | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const setSelectedTemplateId = useSetAtom(selectedTemplateIdAtom);
  const setTemplateAtom = useSetAtom(templateAtom);
  const setQueryParams = useSetAtom(queryParamsAtom);
  const setQueryOptions = useSetAtom(queryOptionsAtom);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await getTemplate(templateId);
        if (cancelled) return;

        const defaults = data.query_schema.defaults ?? {};
        const options = await getOptions(templateId, defaults);

        if (cancelled) return;

        setTemplate(data);
        setSelectedTemplateId(templateId);
        setTemplateAtom(data);
        setQueryParams(defaults);
        setQueryOptions(options);
      } catch (e) {
        if (!cancelled) setError(String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [
    setQueryOptions,
    setQueryParams,
    setSelectedTemplateId,
    setTemplateAtom,
    templateId,
  ]);

  if (loading) {
    return <p className="mt-6 text-sm text-muted-foreground">Loading template…</p>;
  }

  if (error) {
    return (
      <p className="mt-6 text-sm text-destructive">
        {error.includes("Mock") || error.includes("not implemented")
          ? `The "${templateId}" dashboard is not wired yet. Open Malaria to explore vector occurrences and upcoming risk / intervention layers.`
          : error}
      </p>
    );
  }

  if (!template) return null;

  return (
    <>
      <p className="max-w-2xl text-muted-foreground">{template.description}</p>
      <DashboardConfigureForm template={template} />
    </>
  );
}
