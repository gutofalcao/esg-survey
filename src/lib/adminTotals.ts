export interface AdminSourceRow { organization_id: string; years: unknown; is_biomass: boolean | null; updated_at: string }
export interface AdminTotal { count: number; year: number | null; emission: number; lastActivity: string }

/** Total em tCO₂e do último ano com dados de cada empresa, sem somar anos diferentes nem CO₂ biogênico. */
export function sourceTotals(rows: AdminSourceRow[]): Map<string, AdminTotal> {
  const result = new Map<string, AdminTotal>();
  const byYear = new Map<string, Map<number, number>>();
  for (const row of rows) {
    const total = result.get(row.organization_id) ?? { count: 0, year: null, emission: 0, lastActivity: row.updated_at };
    total.count++;
    if (row.updated_at > total.lastActivity) total.lastActivity = row.updated_at;
    result.set(row.organization_id, total);
    if (row.is_biomass) continue;
    const years = byYear.get(row.organization_id) ?? new Map<number, number>();
    for (const [year, entry] of Object.entries((row.years ?? {}) as Record<string, { emission?: number }>)) {
      const emission = Number(entry?.emission);
      if (emission > 0) years.set(Number(year), (years.get(Number(year)) ?? 0) + emission);
    }
    byYear.set(row.organization_id, years);
  }
  for (const [org, years] of byYear) {
    const year = years.size ? Math.max(...years.keys()) : null;
    if (year !== null) Object.assign(result.get(org)!, { year, emission: years.get(year)! });
  }
  return result;
}
