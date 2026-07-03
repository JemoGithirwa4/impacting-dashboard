"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useAtomValue } from "jotai";

import { DashboardMapFilterBar } from "@/components/dashboard/dashboard-map-filter-bar";
import { MapViewControls } from "@/components/map/map-view-controls";
import { Button } from "@/components/ui/button";
import { mapConfigurationAtom } from "@/state";

interface DashboardViewPanelProps {
  templateId: string;
}

export function DashboardViewPanel({ templateId }: DashboardViewPanelProps) {
  const config = useAtomValue(mapConfigurationAtom);

  if (!config) {
    return (
      <div className="mt-8 space-y-4">
        <p className="text-muted-foreground">
          No map configuration found. Configure filters first.
        </p>
        <Button variant="outline" className="btn-on-maroon" asChild>
          <Link href={`/dashboard/${templateId}`}>
            <ArrowLeft className="size-4" aria-hidden />
            Back to configure
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">{config.title}</h2>
          {config.description && (
            <p className="mt-1 text-sm text-muted-foreground">{config.description}</p>
          )}
        </div>
        <DashboardMapFilterBar templateId={templateId} variant="inline" />
      </div>

      <MapViewControls config={config} />

      <div className="flex gap-3">
        <Button variant="outline" className="btn-on-maroon" asChild>
          <Link href={`/dashboard/${templateId}`}>
            <ArrowLeft className="size-4" aria-hidden />
            Reconfigure
          </Link>
        </Button>
        <Button variant="outline" className="btn-on-maroon" asChild>
          <Link href="/">All dashboards</Link>
        </Button>
      </div>
    </div>
  );
}
