import { atom } from "jotai";

import type {
  MapConfiguration,
  QueryOptions,
  QueryParams,
  Template,
} from "@/lib/types";

export const selectedTemplateIdAtom = atom<string | null>(null);

export const templateAtom = atom<Template | null>(null);

export const queryParamsAtom = atom<QueryParams>({});

export const queryOptionsAtom = atom<QueryOptions | null>(null);

export const mapConfigurationAtom = atom<MapConfiguration | null>(null);

export const activeLayerIdsAtom = atom<string[]>([]);

export const timeCurrentAtom = atom<string | null>(null);

export const isConfiguringAtom = atom(false);
