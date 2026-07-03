export type QueryFieldType =
  | "string"
  | "number"
  | "integer"
  | "boolean"
  | "date"
  | "date-range"
  | "date-time"
  | "date-time-range"
  | "enum"
  | "multi-enum"
  | "bbox";

export type QueryInputType =
  | "select"
  | "multi-select"
  | "autocomplete"
  | "slider"
  | "range-slider"
  | "toggle"
  | "text"
  | "number"
  | "date-picker"
  | "bbox-picker";

export interface QueryField {
  type: QueryFieldType;
  label: string;
  description?: string;
  required?: boolean;
  options?: string[] | number[] | string; // static array or dynamic e.g. "from_stac:collections"
  multiple?: boolean;
  depends_on?: string[];
  placeholder?: string;
  input_type?: QueryInputType;
  min?: number;
  max?: number;
  step?: number;
  default?: unknown;
  group?: string;
  order?: number;
}

export type QueryConstraintType =
  | "requires_all"
  | "requires_any"
  | "excludes"
  | "custom";

export interface QueryConstraint {
  type: QueryConstraintType;
  fields: string[];
  message?: string;
  expression?: string;
}

export interface QuerySchema {
  fields: Record<string, QueryField>;
  defaults?: Record<string, unknown>;
  constraints?: QueryConstraint[];
}

/** User's current filter values while filling the form */
export type QueryParams = Record<string, unknown>;

export interface FieldOptions {
  type: "enum" | "date-range" | "bbox" | "number-range";
  options?: (string | number)[];
  range?: {
    min?: string | number;
    max?: string | number;
    step?: string | number;
  };
  bbox?: [number, number, number, number];
}

export interface QueryOptions {
  context?: QueryParams;
  fields: Record<string, FieldOptions>;
}