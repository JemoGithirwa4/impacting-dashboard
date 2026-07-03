import type { DefaultConfiguration, MapConfiguration } from "./map-configuration";
import type { QuerySchema } from "./query-schema";

export interface TemplateSummary {
  id: string;
  title: string;
  description: string;
  keywords?: string[];
  category?: string;
  icon?: string;
  color?: string;
  priority?: number;
  is_featured?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Template extends TemplateSummary {
  query_schema: QuerySchema;
  default_configuration: DefaultConfiguration;
  version?: string;
  author?: string;
}

export interface TemplateListResponse {
  templates: TemplateSummary[];
  total: number;
}

/** POST /configure response */
export type ConfigureResponse = MapConfiguration;