import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  ALL_FUELS,
  REFRIGERANTS,
  SIN_EMISSION_FACTORS,
  type Fuel,
  type Refrigerant,
} from "@/data/fuelDatabase";
import { DEFAULT_GWP, type GHGGas } from "@/data/ghgData";

export interface RefEmissionFactor {
  id: string;
  key: string;
  name: string;
  category: Fuel["category"];
  unit: string;
  density: number | null;
  co2_ef: number;
  ch4_ef: number;
  n2o_ef: number;
  co2_biogenic: number | null;
  source: string;
  version: string;
  valid_from: string | null;
  notes: string;
  is_active: boolean;
  updated_at: string;
}

export interface RefGridFactor {
  id: string;
  year: number;
  factor_tco2_mwh: number;
  source: string;
  notes: string;
  is_active: boolean;
  updated_at: string;
}

export interface RefGwpValue {
  id: string;
  gas: string;
  gwp: number;
  reference_set: string;
  notes: string;
  is_active: boolean;
  updated_at: string;
}

export interface RefMethodologySource {
  id: string;
  name: string;
  publisher: string;
  version: string;
  url: string;
  published_at: string | null;
  notes: string;
  is_active: boolean;
  updated_at: string;
}

const BASE_GAS_KEYS = Object.keys(DEFAULT_GWP);

/**
 * Bases de cálculo globais mantidas pelo Super Admin.
 * Quando o banco tem registros ativos, eles substituem os valores embutidos no código.
 */
export function useReferenceData() {
  const [factors, setFactors] = useState<RefEmissionFactor[]>([]);
  const [gridFactors, setGridFactors] = useState<RefGridFactor[]>([]);
  const [gwpValues, setGwpValues] = useState<RefGwpValue[]>([]);
  const [sources, setSources] = useState<RefMethodologySource[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [f, g, w, s] = await Promise.all([
      (supabase as any).from("ref_emission_factors").select("*").order("name"),
      (supabase as any).from("ref_grid_factors").select("*").order("year", { ascending: false }),
      (supabase as any).from("ref_gwp_values").select("*").order("gas"),
      (supabase as any).from("ref_methodology_sources").select("*").order("name"),
    ]);
    setFactors((f.data || []) as RefEmissionFactor[]);
    setGridFactors((g.data || []) as RefGridFactor[]);
    setGwpValues((w.data || []) as RefGwpValue[]);
    setSources((s.data || []) as RefMethodologySource[]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  // --- Combustíveis (mescla base do código com a base gerida no admin) ---
  const dbFuels: Fuel[] = factors
    .filter(f => f.is_active)
    .map(f => ({
      id: f.key,
      name: f.name,
      category: f.category,
      unit: f.unit,
      density: f.density ?? undefined,
      co2_ef: f.co2_ef,
      ch4_ef: f.ch4_ef,
      n2o_ef: f.n2o_ef,
      co2_biogenic: f.co2_biogenic ?? undefined,
      source: f.source,
    }));
  const fuels: Fuel[] = dbFuels.length ? dbFuels : ALL_FUELS;

  // --- Fator do SIN por ano ---
  const sinFactors: Record<number, number> = { ...SIN_EMISSION_FACTORS };
  gridFactors.filter(g => g.is_active).forEach(g => { sinFactors[g.year] = g.factor_tco2_mwh; });

  // --- GWP dos gases principais ---
  const gwp: Record<string, number> = { ...DEFAULT_GWP };
  gwpValues.filter(v => v.is_active).forEach(v => { gwp[v.gas] = v.gwp; });

  // --- Refrigerantes (gases de GWP que não são os 7 gases principais) ---
  const dbRefrigerants: Refrigerant[] = gwpValues
    .filter(v => v.is_active && !BASE_GAS_KEYS.includes(v.gas))
    .map(v => ({ id: v.id, name: v.gas, gwp: v.gwp, source: v.reference_set }));
  const refrigerants: Refrigerant[] = dbRefrigerants.length ? dbRefrigerants : REFRIGERANTS;

  return {
    loading,
    reload: load,
    factors, gridFactors, gwpValues, sources,
    fuels, sinFactors, gwp, refrigerants,
    getGwp: (gas: GHGGas) => gwp[gas] ?? DEFAULT_GWP[gas] ?? 1,
  };
}
