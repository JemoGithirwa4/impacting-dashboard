"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Checkbox from "@radix-ui/react-checkbox";
import { useAtom } from "jotai";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { Popover } from "radix-ui";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { configure, getOptions, getTemplate } from "@/lib/api";
import {
  clearDependentParams,
  dependenciesMet,
  formatLabel,
  sortedFieldEntries,
} from "@/lib/dashboard/query-form-utils";
import type { QueryField, QueryParams } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  mapConfigurationAtom,
  queryOptionsAtom,
  queryParamsAtom,
  templateAtom,
} from "@/state";
interface DashboardMapFilterBarProps {
  templateId: string;
  variant?: "card" | "inline";
}

const HIDDEN_FILTER_FIELDS = new Set(["disease", "datetime"]);

function speciesSummary(selected: string[]): string {
  if (selected.length === 0) return "All species";
  if (selected.length === 1) return formatLabel(selected[0]!);
  return `${selected.length} species selected`;
}

interface SpeciesMultiSelectProps {
  id: string;
  label: string;
  options: string[];
  selected: string[];
  disabled?: boolean;
  compact?: boolean;
  onApply: (next: string[]) => void;
}

const SPECIES_APPLY_MS = 400;

function SpeciesMultiSelect({
  id,
  label,
  options,
  selected,
  disabled,
  compact,
  onApply,
}: SpeciesMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(selected);
  const applyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedRef = useRef(selected);

  selectedRef.current = selected;

  useEffect(() => {
    return () => {
      if (applyTimerRef.current) clearTimeout(applyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (open) setPending(selected);
  }, [open, selected]);

  const flushApply = useCallback(
    (next: string[]) => {
      if (applyTimerRef.current) {
        clearTimeout(applyTimerRef.current);
        applyTimerRef.current = null;
      }
      if (!arraysEqual(next, selectedRef.current)) {
        onApply(next);
      }
    },
    [onApply]
  );

  const scheduleApply = useCallback(
    (next: string[]) => {
      if (applyTimerRef.current) clearTimeout(applyTimerRef.current);
      applyTimerRef.current = setTimeout(() => {
        applyTimerRef.current = null;
        if (!arraysEqual(next, selectedRef.current)) {
          onApply(next);
        }
      }, SPECIES_APPLY_MS);
    },
    [onApply]
  );

  const handleOpenChange = (next: boolean) => {
    if (!next && open) {
      flushApply(pending);
    }
    setOpen(next);
  };

  const toggle = (opt: string) => {
    setPending((current) => {
      const next = current.includes(opt)
        ? current.filter((value) => value !== opt)
        : [...current, opt];
      scheduleApply(next);
      return next;
    });
  };

  const clearAll = () => {
    setPending([]);
    flushApply([]);
  };

  const displaySelected = open ? pending : selected;

  return (
    <div
      className={cn(
        compact
          ? "w-full min-w-[150px] space-y-1.5 sm:w-[180px]"
          : "min-w-[200px] flex-1 space-y-1.5 sm:max-w-xs"
      )}
    >
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <Popover.Root open={open} onOpenChange={handleOpenChange}>
        <Popover.Trigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled || options.length === 0}
            className={cn(
              "flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-input bg-card px-2.5 text-sm transition-colors outline-none select-none",
              "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
              "disabled:cursor-not-allowed disabled:opacity-50"
            )}
          >
            <span className="truncate text-left">
              {options.length === 0
                ? "Select a country first"
                : speciesSummary(displaySelected)}
            </span>
            <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            className="z-50 w-(--radix-popover-trigger-width) max-h-60 overflow-y-auto rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10"
          >
            <button
              type="button"
              onClick={clearAll}
              className={cn(
                "flex w-full cursor-pointer items-center rounded-md px-2 py-1.5 text-sm hover:bg-muted",
                pending.length === 0 && "bg-muted font-medium text-foreground"
              )}
            >
              All species
            </button>
            <div className="my-1 h-px bg-border" aria-hidden />
            {options.map((opt) => {
              const checked = pending.includes(opt);
              return (
                <label
                  key={opt}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
                >
                  <Checkbox.Root
                    checked={checked}
                    onCheckedChange={() => toggle(opt)}
                    className="flex size-4 shrink-0 items-center justify-center rounded border border-input bg-card data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
                  >
                    <Checkbox.Indicator>
                      <CheckIcon className="size-3" />
                    </Checkbox.Indicator>
                  </Checkbox.Root>
                  <span className="truncate">{formatLabel(opt)}</span>
                </label>
              );
            })}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort();
  const sortedB = [...b].sort();
  return sortedA.every((value, index) => value === sortedB[index]);
}

export function DashboardMapFilterBar({
  templateId,
  variant = "inline",
}: DashboardMapFilterBarProps) {
  const [template, setTemplate] = useAtom(templateAtom);
  const [queryParams, setQueryParams] = useAtom(queryParamsAtom);
  const [queryOptions, setQueryOptions] = useAtom(queryOptionsAtom);
  const [mapConfig, setMapConfiguration] = useAtom(mapConfigurationAtom);
  const [loading, setLoading] = useState(!template);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      setLoading(true);
      try {
        let currentTemplate = template?.id === templateId ? template : null;
        if (!currentTemplate) {
          currentTemplate = await getTemplate(templateId);
          if (cancelled) return;
          setTemplate(currentTemplate);
        }

        const params =
          Object.keys(queryParams).length > 0
            ? queryParams
            : {
                ...(currentTemplate.query_schema.defaults ?? {}),
                ...(mapConfig?.query_params ?? {}),
              };

        const options = await getOptions(templateId, params);
        if (cancelled) return;

        setQueryParams(params);
        setQueryOptions(options);
      } catch (e) {
        if (!cancelled) console.error(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- bootstrap once per template
  }, [templateId]);

  const fields = template?.query_schema.fields ?? {};
  const filterEntries = useMemo(
    () =>
      sortedFieldEntries(fields).filter(
        ([name, field]) =>
          !HIDDEN_FILTER_FIELDS.has(name) &&
          dependenciesMet(field, queryParams) &&
          (field.type === "enum" || field.type === "multi-enum")
      ),
    [fields, queryParams]
  );

  const getEnumOptions = useCallback(
    (name: string, field: QueryField): string[] => {
      const dynamic = queryOptions?.fields[name]?.options;
      if (dynamic?.length) return dynamic.map(String);
      if (Array.isArray(field.options)) return field.options.map(String);
      return [];
    },
    [queryOptions]
  );

  const applyConfiguration = useCallback(
    async (next: QueryParams) => {
      if (!template) return;

      setUpdating(true);
      try {
        const options = await getOptions(template.id, next);
        const config = await configure(template.id, next);
        setQueryOptions(options);
        setQueryParams(next);
        setMapConfiguration(config);
      } catch (e) {
        alert(String(e));
      } finally {
        setUpdating(false);
      }
    },
    [setMapConfiguration, setQueryOptions, setQueryParams, template]
  );

  const updateField = useCallback(
    async (name: string, value: unknown) => {
      if (!template) return;

      let next = { ...queryParams, [name]: value };
      next = clearDependentParams(name, fields, next);
      await applyConfiguration(next);
    },
    [applyConfiguration, fields, queryParams, template]
  );

  if (loading) {
    if (variant === "inline") {
      return (
        <div
          className="h-[52px] w-full max-w-[340px] animate-pulse rounded-lg bg-card/30 md:shrink-0"
          aria-hidden
        />
      );
    }
    return null;
  }

  if (!template || filterEntries.length === 0) {
    return null;
  }

  const isInline = variant === "inline";

  const filterFields = (
    <>
      {filterEntries.map(([name, field]) => {
        if (field.type === "enum") {
          const options = getEnumOptions(name, field);
          const value = queryParams[name] as string | undefined;

          return (
            <div
              key={name}
              className={cn(
                "space-y-1.5",
                isInline ? "w-full min-w-[130px] sm:w-[150px]" : "min-w-[180px] sm:max-w-xs"
              )}
            >
              <Label htmlFor={`map-filter-${name}`} className="text-xs">
                {field.label}
              </Label>
              <Select
                value={value ?? ""}
                onValueChange={(v) => updateField(name, v)}
                disabled={updating || options.length === 0}
              >
                <SelectTrigger id={`map-filter-${name}`} className="w-full">
                  <SelectValue placeholder={`Select ${field.label.toLowerCase()}…`} />
                </SelectTrigger>
                <SelectContent>
                  {options.map((opt) => (
                    <SelectItem key={opt} value={opt}>
                      {formatLabel(opt)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          );
        }

        if (field.type === "multi-enum") {
          const options = getEnumOptions(name, field);
          const selected = (queryParams[name] as string[] | undefined) ?? [];

          return (
            <SpeciesMultiSelect
              key={name}
              id={`map-filter-${name}`}
              label={field.label}
              options={options}
              selected={selected}
              disabled={updating}
              compact={isInline}
              onApply={(next) => updateField(name, next)}
            />
          );
        }

        return null;
      })}
      {updating && isInline && (
        <p className="self-center pb-2 text-xs text-muted-foreground">Updating…</p>
      )}
    </>
  );

  if (isInline) {
    return (
      <div className="flex w-full flex-wrap items-end justify-start gap-3 md:w-auto md:justify-end md:shrink-0">
        {filterFields}
      </div>
    );
  }

  return (
    <div className="on-surface rounded-xl border-2 border-[var(--impacting-forest)] bg-card p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-[var(--impacting-forest)]">Filters</p>
        {updating && (
          <p className="text-xs text-muted-foreground">Updating map…</p>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-4">{filterFields}</div>
    </div>
  );
}
