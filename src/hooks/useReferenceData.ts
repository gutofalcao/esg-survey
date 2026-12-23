import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ALL_FUELS, REFRIGERANTS, SIN_EMISSION_FACTORS } from "@/data/fuelDatabase";
import type { Tables } from "@/integrations/supabase/types";
import { mergeFuels, mergeGridFactors, mergeRefrigerants } from "@/lib/referenceMerge";
import { DEFAULT_GWP, type GHGGas } from "@/data/ghgData";

export type RefEmissionFactor = Tables<"ref_emission_factors">;
export type RefGridFactor = Tables<"ref_grid_factors">;
export type RefGwpValue = Tables<"ref_gwp_values">;
export type RefMethodologySource = Tables<"ref_methodology_sources">;

const BASE_GAS_KEYS = Object.keys(DEFAULT_GWP);
const EMPTY = { factors: [] as RefEmissionFactor[], gridFactors: [] as RefGridFactor[], gwpValues: [] as RefGwpValue[], sources: [] as RefMethodologySource[] };

async function fetchReferenceData(): Promise<typeof EMPTY> {
  const [f, g, w, s] = await Promise.all([
    supabase.from("ref_emission_factors").select("*").order("name"),
    supabase.from("ref_grid_factors").select("*").order("year", { ascending: false }),
    supabase.from("ref_gwp_values").select("*").order("gas"),
    supabase.from("ref_methodology_sources").select("*").order("name"),
  ]);
  if (f.error || g.error || w.error || s.error) throw new Error("Não foi possível carregar as bases de cálculo.");
  return { factors: f.data, gridFactors: g.data, gwpValues: w.data, sources: s.data };
}

/**
 * Bases de cálculo globais mantidas pelo Super Admin, combinadas com as embutidas no código.
 * Uma única consulta é compartilhada por todos os formulários.
 */
export function useReferenceData() {
  const { data = EMPTY, isPending, isError, refetch } = useQuery({
    queryKey: ["reference-data"], queryFn: fetchReferenceData, staleTime: 5 * 60_000,
  });

  const merged = useMemo(() => {
    const gwp: Record<string, number> = { ...DEFAULT_GWP };
    data.gwpValues.filter(v => v.is_active).forEach(v => { gwp[v.gas] = v.gwp; });
    return {
      fuels: mergeFuels(ALL_FUELS, data.factors),
      sinFactors: mergeGridFactors(SIN_EMISSION_FACTORS, data.gridFactors),
      gwp,
      refrigerants: mergeRefrigerants(REFRIGERANTS, data.gwpValues.filter(v => !BASE_GAS_KEYS.includes(v.gas))),
    };
  }, [data]);

  return {
    loading: isPending,
    /** Sem a base do painel, novos lançamentos usariam valores possivelmente desatualizados. */
    error: isError,
    reload: refetch,
    ...data,
    ...merged,
    getGwp: (gas: GHGGas) => merged.gwp[gas] ?? DEFAULT_GWP[gas] ?? 1,
  };
}
