import type { QueryField, QueryParams } from "@/lib/types";

export function sortedFieldEntries(fields: Record<string, QueryField>) {
  return Object.entries(fields).sort(
    ([, a], [, b]) => (a.order ?? 0) - (b.order ?? 0)
  );
}

export function groupFieldEntries(entries: [string, QueryField][]) {
  const groups = new Map<string, [string, QueryField][]>();
  for (const entry of entries) {
    const group = entry[1].group ?? "Filters";
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push(entry);
  }
  return groups;
}

export function dependenciesMet(
  field: QueryField,
  params: QueryParams
): boolean {
  if (!field.depends_on?.length) return true;
  return field.depends_on.every((dep) => {
    const v = params[dep];
    return v !== undefined && v !== null && v !== "";
  });
}

export function clearDependentParams(
  changedField: string,
  fields: Record<string, QueryField>,
  params: QueryParams
): QueryParams {
  const next = { ...params };
  const queue = fieldsDependentOn(changedField, fields);
  const cleared = new Set<string>();

  while (queue.length > 0) {
    const name = queue.shift()!;
    if (cleared.has(name)) continue;
    cleared.add(name);
    delete next[name];
    queue.push(...fieldsDependentOn(name, fields));
  }

  return next;
}

function fieldsDependentOn(
  parent: string,
  fields: Record<string, QueryField>
): string[] {
  return Object.entries(fields)
    .filter(([, f]) => f.depends_on?.includes(parent))
    .map(([name]) => name);
}

export function parseDateRange(value: unknown): { start: string; end: string } {
  if (typeof value !== "string" || !value.includes("/")) {
    return { start: "", end: "" };
  }
  const [start, end] = value.split("/");
  return { start: start ?? "", end: end ?? "" };
}

export function formatDateRange(start: string, end: string): string {
  if (!start || !end) return "";
  return `${start}/${end}`;
}

export function validateRequired(
  fields: Record<string, QueryField>,
  params: QueryParams
): string | null {
  for (const [name, field] of Object.entries(fields)) {
    if (!field.required) continue;
    if (!dependenciesMet(field, params)) continue;
    const v = params[name];
    if (v === undefined || v === null || v === "") {
      return `${field.label} is required`;
    }
    if (Array.isArray(v) && v.length === 0) {
      return `${field.label} is required`;
    }
  }
  return null;
}

export function formatLabel(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
