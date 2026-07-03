"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAtom, useSetAtom } from "jotai";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { configure, getOptions } from "@/lib/api";
import {
  clearDependentParams,
  dependenciesMet,
  formatDateRange,
  formatLabel,
  groupFieldEntries,
  parseDateRange,
  sortedFieldEntries,
  validateRequired,
} from "@/lib/dashboard/query-form-utils";
import type { FieldOptions, QueryField, Template } from "@/lib/types";
import {
  isConfiguringAtom,
  mapConfigurationAtom,
  queryOptionsAtom,
  queryParamsAtom,
} from "@/state";

interface DashboardConfigureFormProps {
  template: Template;
}

export function DashboardConfigureForm({ template }: DashboardConfigureFormProps) {
  const router = useRouter();
  const [queryParams, setQueryParams] = useAtom(queryParamsAtom);
  const [queryOptions, setQueryOptions] = useAtom(queryOptionsAtom);
  const setMapConfiguration = useSetAtom(mapConfigurationAtom);
  const [isConfiguring, setIsConfiguring] = useAtom(isConfiguringAtom);

  const fields = template.query_schema.fields;
  const grouped = useMemo(
    () => groupFieldEntries(sortedFieldEntries(fields)),
    [fields]
  );

  const refreshOptions = useCallback(
    async (params: typeof queryParams) => {
      const options = await getOptions(template.id, params);
      setQueryOptions(options);
    },
    [setQueryOptions, template.id]
  );

  const updateField = useCallback(
    async (name: string, value: unknown) => {
      let next = { ...queryParams, [name]: value };
      next = clearDependentParams(name, fields, next);
      setQueryParams(next);
      await refreshOptions(next);
    },
    [fields, queryParams, refreshOptions, setQueryParams]
  );

  const getEnumOptions = (name: string, field: QueryField): string[] => {
    const dynamic = queryOptions?.fields[name]?.options;
    if (dynamic?.length) return dynamic.map(String);
    if (Array.isArray(field.options)) return field.options.map(String);
    return [];
  };

  const handleExplore = async () => {
    const error = validateRequired(fields, queryParams);
    if (error) {
      alert(error);
      return;
    }

    setIsConfiguring(true);
    try {
      const config = await configure(template.id, queryParams);
      setMapConfiguration(config);
      router.push(`/dashboard/${template.id}/view`);
    } catch (e) {
      alert(String(e));
    } finally {
      setIsConfiguring(false);
    }
  };

  const renderEnumField = (name: string, field: QueryField) => {
    const options = getEnumOptions(name, field);
    const value = queryParams[name] as string | undefined;

    return (
      <div key={name} className="space-y-2">
        <Label htmlFor={name}>
          {field.label}
          {field.required && <span className="text-destructive"> *</span>}
        </Label>
        {field.description && (
          <p className="text-xs text-muted-foreground">{field.description}</p>
        )}
        <Select
          value={value ?? ""}
          onValueChange={(v) => updateField(name, v)}
          disabled={options.length === 0}
        >
          <SelectTrigger id={name} className="w-full">
            <SelectValue placeholder={field.placeholder ?? `Select ${field.label.toLowerCase()}…`} />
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
  };

  const renderMultiEnumField = (name: string, field: QueryField) => {
    const options = getEnumOptions(name, field);
    const selected = (queryParams[name] as string[] | undefined) ?? [];

    const toggle = (opt: string) => {
      const next = selected.includes(opt)
        ? selected.filter((s) => s !== opt)
        : [...selected, opt];
      updateField(name, next);
    };

    return (
      <div key={name} className="space-y-2">
        <Label>
          {field.label}
          {field.required && <span className="text-destructive"> *</span>}
        </Label>
        {field.description && (
          <p className="text-xs text-muted-foreground">{field.description}</p>
        )}
        <div className="flex flex-wrap gap-2">
          {options.length === 0 && (
            <p className="text-xs text-muted-foreground">Select parent filters first</p>
          )}
          {options.map((opt) => {
            const active = selected.includes(opt);
            return (
              <Button
                key={opt}
                type="button"
                size="sm"
                variant={active ? "default" : "outline"}
                onClick={() => toggle(opt)}
              >
                {formatLabel(opt)}
              </Button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderDateRangeField = (name: string, field: QueryField) => {
    const { start, end } = parseDateRange(queryParams[name]);
    const range = (queryOptions?.fields[name] as FieldOptions | undefined)?.range;

    const updateRange = (nextStart: string, nextEnd: string) => {
      updateField(name, formatDateRange(nextStart, nextEnd));
    };

    return (
      <div key={name} className="space-y-2">
        <Label>
          {field.label}
          {field.required && <span className="text-destructive"> *</span>}
        </Label>
        {field.description && (
          <p className="text-xs text-muted-foreground">{field.description}</p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor={`${name}-start`} className="text-xs text-muted-foreground">
              Start
            </Label>
            <Input
              id={`${name}-start`}
              type="date"
              min={range?.min ? String(range.min) : undefined}
              max={range?.max ? String(range.max) : undefined}
              value={start}
              onChange={(e) => updateRange(e.target.value, end)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${name}-end`} className="text-xs text-muted-foreground">
              End
            </Label>
            <Input
              id={`${name}-end`}
              type="date"
              min={range?.min ? String(range.min) : undefined}
              max={range?.max ? String(range.max) : undefined}
              value={end}
              onChange={(e) => updateRange(start, e.target.value)}
            />
          </div>
        </div>
      </div>
    );
  };

  const renderField = (name: string, field: QueryField) => {
    if (!dependenciesMet(field, queryParams)) return null;

    if (field.type === "enum") return renderEnumField(name, field);
    if (field.type === "multi-enum") return renderMultiEnumField(name, field);
    if (field.type === "date-range") return renderDateRangeField(name, field);

    return (
      <div key={name} className="text-sm text-muted-foreground">
        Unsupported field type: {field.type}
      </div>
    );
  };

  return (
    <div className="mt-6 rounded-xl border-2 border-[var(--impacting-forest)] bg-card p-6 shadow-none">
      <div className="space-y-8">
      {[...grouped.entries()].map(([groupName, entries]) => (
        <section key={groupName} className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--impacting-forest)]">
            {groupName}
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            {entries.map(([name, field]) => renderField(name, field))}
          </div>
        </section>
      ))}

      <div className="flex flex-wrap gap-3 border-t border-border pt-6">
        <Button
          type="button"
          disabled={isConfiguring}
          onClick={handleExplore}
        >
          {isConfiguring ? "Generating map…" : "Explore map"}
        </Button>
      </div>
      </div>
    </div>
  );
}
