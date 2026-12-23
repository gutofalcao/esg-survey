import { getScopeTotal, type EmissionSource, type ReductionTarget } from "@/data/ghgData";
import { hasYearData, latestYearWithData } from "@/lib/inventoryYears";

export interface ProductionLike { year: number; volume: number; unit: string }

/** Volume em toneladas no ano, ou null quando não há produção utilizável como denominador. */
export function productionTonnes(production: ProductionLike[], year: number): number | null {
  const row = production.find(p => p.year === year && ["t", "toneladas"].includes(p.unit));
  return row && Number.isFinite(row.volume) && row.volume > 0 ? row.volume : null;
}

export type TargetProgress =
  | { status: "ok"; year: number; base: number; current: number; goal: number; reductionPercent: number; progress: number; unit: string }
  | { status: "missing"; reason: string };

/**
 * Andamento de uma meta no último ano com inventário. Meta de intensidade compara tCO₂e por tonelada
 * produzida; sem o dado necessário o andamento fica indefinido em vez de virar 0% ou 100%.
 */
export function targetProgress(target: ReductionTarget, sources: EmissionSource[], production: ProductionLike[], years?: number[]): TargetProgress {
  const missing = (reason: string): TargetProgress => ({ status: "missing", reason });
  if (!hasYearData(sources, target.baseYear)) return missing(`Sem dados do ano base ${target.baseYear}.`);
  const year = latestYearWithData(sources, years?.filter(y => y > target.baseYear && y <= target.targetYear));
  if (year === null || year <= target.baseYear) return missing(`Ainda não há inventário posterior ao ano base ${target.baseYear}.`);

  let base = getScopeTotal(sources, target.scope, target.baseYear);
  let current = getScopeTotal(sources, target.scope, year);
  let unit = "tCO₂e";
  if (target.type === "intensidade") {
    const baseVolume = productionTonnes(production, target.baseYear);
    const volume = productionTonnes(production, year);
    if (baseVolume === null || volume === null) return missing(`Cadastre a produção em toneladas de ${baseVolume === null ? target.baseYear : year} para acompanhar a intensidade.`);
    base /= baseVolume; current /= volume; unit = "tCO₂e/t";
  }
  if (base <= 0) return missing(`O Escopo ${target.scope} não tem emissões no ano base ${target.baseYear}.`);
  const reductionPercent = (1 - current / base) * 100;
  return {
    status: "ok", year, base, current, unit, reductionPercent,
    goal: base * (1 - target.reductionPercent / 100),
    progress: Math.max(0, Math.min(100, (reductionPercent / target.reductionPercent) * 100)),
  };
}
