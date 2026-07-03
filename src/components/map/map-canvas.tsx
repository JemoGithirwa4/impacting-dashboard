"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";

import { ImpactingMap } from "@/lib/map";
import type { MapConfiguration } from "@/lib/types";

export interface MapCanvasHandle {
  getMap: () => ImpactingMap | null;
}

interface MapCanvasProps {
  config: MapConfiguration;
  className?: string;
}

export const MapCanvas = forwardRef<MapCanvasHandle, MapCanvasProps>(
  function MapCanvas({ config, className }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<ImpactingMap | null>(null);

    useImperativeHandle(ref, () => ({
      getMap: () => mapRef.current,
    }));

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const instance = new ImpactingMap(container);
      mapRef.current = instance;

      instance
        .loadConfiguration(config, config.time_config?.current ?? null)
        .catch((err) => {
          console.error("Failed to load map configuration", err);
        });

      return () => {
        instance.destroy();
        mapRef.current = null;
      };
    }, [config]);

    return (
      <div
        ref={containerRef}
        className={
          className ??
          "h-[min(70vh,560px)] w-full rounded-xl border border-border"
        }
        role="region"
        aria-label="Map"
      />
    );
  }
);
