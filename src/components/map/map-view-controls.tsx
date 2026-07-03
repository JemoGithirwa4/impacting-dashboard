"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAtom } from "jotai";
import { Pause, Play } from "lucide-react";

import { MapCanvas, type MapCanvasHandle } from "@/components/map/map-canvas";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { layerKey } from "@/lib/api/stac-client";
import { formatMonthLabel, monthsBetween } from "@/lib/data/aedes-wms";
import type { MapConfiguration } from "@/lib/types";
import { timeCurrentAtom } from "@/state";

interface MapViewControlsProps {
  config: MapConfiguration;
}

/** Milliseconds to advance one month while playing. */
const MONTH_PLAY_MS = 5000;

function yearFromIso(iso: string): number {
  return new Date(iso).getUTCFullYear();
}

function isoFromYear(year: number): string {
  return new Date(Date.UTC(year, 0, 15)).toISOString();
}

function isoFromMonth(period: string): string {
  return `${period}-01T00:00:00Z`;
}

export function MapViewControls({ config }: MapViewControlsProps) {
  const mapRef = useRef<MapCanvasHandle>(null);
  const [, setTimeCurrent] = useAtom(timeCurrentAtom);

  const range = config.time_config?.range;
  const isMonthly = config.time_config?.step === "P1M";

  const months = useMemo(() => {
    if (!isMonthly || !range?.min || !range?.max) return [];
    return monthsBetween(range.min, range.max);
  }, [isMonthly, range?.min, range?.max]);

  const minYear = range?.min ? yearFromIso(range.min) : 2000;
  const maxYear = range?.max ? yearFromIso(range.max) : new Date().getUTCFullYear();

  const hasWmsLayer = config.layers.some(
    (layer) => layer.x_dashboard?.wms_catalog === "aedes-aegypti"
  );

  const showTimeSlider =
    config.time_config?.enabled !== false &&
    (isMonthly ||
      config.layers.some(
        (layer) =>
          layer.visible !== false &&
          layer.stac_ref.collection === "disease-risk-models"
      ));

  const configStartIso =
    config.time_config?.current ?? range?.min ?? "2015-01-01T00:00:00Z";

  const initialMonthIndex = useMemo(() => {
    if (!months.length) return 0;
    const period = configStartIso.slice(0, 7);
    const idx = months.indexOf(period);
    return idx >= 0 ? idx : 0;
  }, [configStartIso, months]);

  const [playhead, setPlayhead] = useState(initialMonthIndex);
  const [sliderYear, setSliderYear] = useState(() => yearFromIso(configStartIso));
  const [isPlaying, setIsPlaying] = useState(false);

  const playheadRef = useRef(playhead);
  const lastAppliedMonthRef = useRef(initialMonthIndex);

  const layerEntries = useMemo(
    () =>
      config.layers.map((layer, i) => ({
        key: layerKey(layer, i),
        title: layer.title ?? layer.stac_ref.collection ?? `Layer ${i + 1}`,
        visible: layer.visible !== false,
      })),
    [config.layers]
  );

  const [visibility, setVisibility] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(layerEntries.map((l) => [l.key, l.visible]))
  );

  useEffect(() => {
    setIsPlaying(false);
    if (isMonthly && months.length) {
      const period = configStartIso.slice(0, 7);
      const idx = months.indexOf(period);
      const monthIdx = idx >= 0 ? idx : 0;
      setPlayhead(monthIdx);
      playheadRef.current = monthIdx;
      lastAppliedMonthRef.current = monthIdx;
    } else {
      setSliderYear(yearFromIso(configStartIso));
    }
    setTimeCurrent(configStartIso);
  }, [config.id, configStartIso, isMonthly, months, setTimeCurrent]);

  const applyTimeYear = useCallback(
    (year: number) => {
      const iso = isoFromYear(year);
      setTimeCurrent(iso);
      mapRef.current?.getMap()?.setTime(iso);
    },
    [setTimeCurrent]
  );

  const applyTimeMonth = useCallback(
    (index: number) => {
      const period = months[index];
      if (!period) return;
      const iso = isoFromMonth(period);
      setTimeCurrent(iso);
      mapRef.current?.getMap()?.setTime(iso);
    },
    [months, setTimeCurrent]
  );

  useEffect(() => {
    if (!isPlaying || months.length < 2) return;

    let rafId = 0;
    let lastTs = performance.now();
    const monthsPerMs = 1 / MONTH_PLAY_MS;

    const tick = (ts: number) => {
      const delta = ts - lastTs;
      lastTs = ts;

      const lastIndex = months.length - 1;
      let next = playheadRef.current + delta * monthsPerMs;

      if (next >= lastIndex) {
        next = lastIndex;
        playheadRef.current = next;
        setPlayhead(next);

        if (lastIndex !== lastAppliedMonthRef.current) {
          lastAppliedMonthRef.current = lastIndex;
          applyTimeMonth(lastIndex);
        }

        setIsPlaying(false);
        return;
      }

      playheadRef.current = next;
      setPlayhead(next);

      const monthIdx = Math.floor(next);
      if (monthIdx !== lastAppliedMonthRef.current) {
        lastAppliedMonthRef.current = monthIdx;
        applyTimeMonth(monthIdx);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [applyTimeMonth, isPlaying, months.length]);

  const onYearSliderChange = (value: number[]) => {
    const year = value[0] ?? minYear;
    setSliderYear(year);
    applyTimeYear(year);
  };

  const onMonthSliderChange = (value: number[]) => {
    if (isPlaying) return;

    const raw = value[0] ?? 0;
    const index = Math.min(months.length - 1, Math.max(0, Math.round(raw)));
    playheadRef.current = index;
    lastAppliedMonthRef.current = index;
    setPlayhead(index);
    applyTimeMonth(index);
  };

  const onMonthSliderPointerDown = () => {
    if (isPlaying) setIsPlaying(false);
  };

  const onTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }

    if (months.length === 0) return;

    const atEnd = playheadRef.current >= months.length - 1;
    if (atEnd) {
      playheadRef.current = 0;
      lastAppliedMonthRef.current = -1;
      setPlayhead(0);
      applyTimeMonth(0);
    }

    setIsPlaying(true);
  };

  const onToggleLayer = (key: string, on: boolean) => {
    setVisibility((prev) => ({ ...prev, [key]: on }));
    mapRef.current?.getMap()?.setLayerVisibility(key, on);
  };

  const displayMonthIndex = Math.floor(playhead);

  const currentMonthLabel =
    months[displayMonthIndex] != null
      ? formatMonthLabel(months[displayMonthIndex])
      : "";

  const showControlsPanel =
    (showTimeSlider && isMonthly && months.length > 0) ||
    (showTimeSlider && !isMonthly) ||
    (layerEntries.length === 1 && hasWmsLayer) ||
    layerEntries.length > 1;

  return (
    <div className="space-y-4">
      <MapCanvas ref={mapRef} config={config} />

      {showControlsPanel && (
      <div className="rounded-xl border-2 border-[var(--impacting-forest)] bg-card p-4 shadow-none space-y-4">
        {showTimeSlider && isMonthly && months.length > 0 && (
          <div className="w-full space-y-2">
            <Label className="text-sm font-medium text-[var(--impacting-forest)]">
              Month · {currentMonthLabel}
            </Label>

            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="shrink-0"
                onClick={onTogglePlay}
                aria-label={isPlaying ? "Pause month animation" : "Play month animation"}
                aria-pressed={isPlaying}
              >
                {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
              </Button>

              <div className="min-w-0 flex-1" onPointerDown={onMonthSliderPointerDown}>
                <Slider
                  min={0}
                  max={months.length - 1}
                  step={0.01}
                  value={[playhead]}
                  onValueChange={onMonthSliderChange}
                  className="py-2"
                />
              </div>
            </div>

            <div className="flex justify-between pl-12 text-xs text-muted-foreground">
              <span>{formatMonthLabel(months[0]!)}</span>
              <span>{formatMonthLabel(months[months.length - 1]!)}</span>
            </div>
          </div>
        )}

        {showTimeSlider && !isMonthly && (
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex-1 min-w-[220px] space-y-2">
              <Label className="text-sm font-medium text-[var(--impacting-forest)]">
                Risk model year · {sliderYear}
              </Label>
              <Slider
                min={minYear}
                max={maxYear}
                step={1}
                value={[sliderYear]}
                onValueChange={onYearSliderChange}
                className="py-2"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{minYear}</span>
                <span>{maxYear}</span>
              </div>
            </div>
          </div>
        )}

        {!showTimeSlider && layerEntries.length === 1 && hasWmsLayer && (
          <p className="text-sm text-muted-foreground">
            Press play to animate through monthly Aedes aegypti suitability, or drag
            the slider to pick a month.
          </p>
        )}

        {layerEntries.length > 1 && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {layerEntries.map((layer) => (
              <label
                key={layer.key}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2 text-sm"
              >
                <span>{layer.title}</span>
                <Switch
                  checked={visibility[layer.key] ?? true}
                  onCheckedChange={(on) => onToggleLayer(layer.key, on)}
                />
              </label>
            ))}
          </div>
        )}
      </div>
      )}
    </div>
  );
}
