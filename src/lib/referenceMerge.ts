import { type Fuel, type Refrigerant } from "@/data/fuelDatabase";

// Regra única de combinação: a base do painel de administração prevalece sobre a embutida no código,
// item a item. Registro desativado no painel deixa de ser oferecido.

export interface FuelRow {
  key: string; name: string; category: string; unit: string; density: number | null;
  co2_ef: number; ch4_ef: number; n2o_ef: number; co2_biogenic: number | null; source: string; is_active: boolean;
}

/** Valores de gasolina C distribuídos com o aplicativo até 2026, que não correspondem a nenhuma mistura legal. */
const LEGACY_GASOLINE_C = 1.8634;
const near = (a: number, b: number) => Math.abs(a - b) < 0.0005;

export function mergeFuels(base: Fuel[], rows: FuelRow[]): Fuel[] {
  const byKey = new Map(rows.map(row => [row.key, row]));
  const merged = base.flatMap((fuel): Fuel[] => {
    const row = byKey.get(fuel.id);
    if (!row) return [fuel];
    byKey.delete(fuel.id);
    if (!row.is_active) return [];
    // A mistura por ano só deixa de valer quando o administrador cadastrou um fator realmente próprio.
    if (fuel.blend && (near(row.co2_ef, fuel.co2_ef) || (fuel.id === "gasolina_c" && near(row.co2_ef, LEGACY_GASOLINE_C)))) {
      const { co2_ef: _co2, co2_biogenic: _biogenic, ...other } = fromRow(row);
      return [{ ...fuel, ...other, density: other.density ?? fuel.density }];
    }
    return [fromRow(row)];
  });
  return [...merged, ...[...byKey.values()].filter(row => row.is_active).map(fromRow)];
}

function fromRow(row: FuelRow): Fuel {
  return {
    id: row.key, name: row.name, category: row.category as Fuel["category"], unit: row.unit,
    density: row.density ?? undefined, co2_ef: row.co2_ef, ch4_ef: row.ch4_ef, n2o_ef: row.n2o_ef,
    co2_biogenic: row.co2_biogenic ?? undefined, source: row.source,
  };
}

export function mergeGridFactors(base: Record<number, number>, rows: { year: number; factor_tco2_mwh: number; is_active: boolean }[]) {
  const merged: Record<number, number> = { ...base };
  for (const row of rows) {
    if (row.is_active) merged[row.year] = row.factor_tco2_mwh;
    else delete merged[row.year];
  }
  return merged;
}

const refrigerantKey = (name: string) => name.toUpperCase().replace("₆", "6").replace("₂", "2").replace(/\(.*\)/, "").replace(/[^A-Z0-9]/g, "");

export function mergeRefrigerants(base: Refrigerant[], rows: { id: string; gas: string; gwp: number; reference_set: string; is_active: boolean }[]): Refrigerant[] {
  const byKey = new Map(rows.map(row => [refrigerantKey(row.gas), row]));
  const toRefrigerant = (row: (typeof rows)[number]): Refrigerant => ({ id: row.id, name: row.gas, gwp: row.gwp, source: `IPCC ${row.reference_set}` });
  const merged = base.flatMap(item => {
    const key = refrigerantKey(item.name);
    const row = byKey.get(key);
    if (!row) return [item];
    byKey.delete(key);
    return row.is_active ? [toRefrigerant(row)] : [];
  });
  return [...merged, ...[...byKey.values()].filter(row => row.is_active).map(toRefrigerant)];
}
