import publishedData from "@/data/publicInventories.json";
import type { EmissionSource } from "@/data/ghgData";
import { annualScenarios } from "../../supabase/functions/recommend-reductions/contracts";

// Public aggregates are display-only: never feed these into imports, AI requests,
// category-level inventories or production records. No source/gas breakdown is claimed.
export const publicInventories = publishedData;
export type PublicInventory = typeof publishedData[number];
export const simulationYears = [2027, 2028, 2029];
export const defaultSimulationRates = () => ({ 2027: 5, 2028: 10, 2029: 15 });

export function publicInventoryScenarios(inventory: PublicInventory, rates: Record<number, number>, reduceScope1: boolean, reduceScope2: boolean) {
  const [scope1, scope2, scope3] = inventory.scopes;
  const total = scope1 + scope2 + scope3;
  const baseline = { production: null, categories: inventory.scopes.map((emission, i) => ({ scope: i + 1, categoryId: "agregado_publicado", emission })) };
  return simulationYears.map(year => {
    const rawRate = rates[year] ?? 0;
    const rate = Number.isFinite(rawRate) ? Math.max(0, Math.min(100, rawRate)) : 0;
    // 2026 is only the start of the sensitivity exercise, not an invented inventory.
    const rows = annualScenarios(2026, year - 2026, total, baseline, [
      { scope: 1, categoryId: "agregado_publicado", selected: reduceScope1, reductionPercent: rate, fullYear: year },
      { scope: 2, categoryId: "agregado_publicado", selected: reduceScope2, reductionPercent: rate, fullYear: year },
    ], {});
    const result = rows[rows.length - 1];
    const s1 = scope1 * (1 - (reduceScope1 ? rate / 100 : 0));
    const s2 = scope2 * (1 - (reduceScope2 ? rate / 100 : 0));
    const operationalRatio = scope1 + scope2 > 0 ? (s1 + s2) / (scope1 + scope2) : 1;
    return { year, scope1: s1, scope2: s2, scope3, total: result?.withActions ?? total, avoided: result?.avoided ?? 0, reductionPercent: result?.reductionPercent ?? 0,
      intensity: inventory.intensity === null ? null : inventory.intensity * operationalRatio };
  });
}

// Adapter only for the existing emissions charts. These values are already tCO2e,
// not activity data or an assertion that the aggregate comprises only CO2 gas.
export function publicChartSources(inventory: PublicInventory, scenarios: ReturnType<typeof publicInventoryScenarios>): EmissionSource[] {
  return inventory.scopes.map((emission, index) => ({
    id: `demo-${inventory.id}-scope-${index + 1}`, scope: (index + 1) as 1 | 2 | 3,
    categoryId: "agregado_publicado", source: `Total publicado do escopo ${index + 1}`,
    description: "Agregado público em CO₂e, sem detalhamento por gás ou categoria; somente demonstração.",
    gas: "CO2", inputUnit: "tCO2e", emissionFactor: 1000, emissionFactorUnit: "kgCO₂e/tCO₂e", gwp: 1,
    isBiomass: false, methodology: inventory.url,
    years: Object.fromEntries([
      [inventory.year, { activityData: emission, emission }],
      ...scenarios.map(row => { const value = [row.scope1, row.scope2, row.scope3][index]; return [row.year, { activityData: value, emission: value }]; }),
    ]),
  }));
}