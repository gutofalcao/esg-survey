import type { EmissionSource } from "@/data/ghgData";
import type { Tables } from "@/integrations/supabase/types";

export type PeriodType = "monthly" | "quarterly" | "annual";
export type PeriodStatus = "draft" | "review" | "closed";
export type PeriodEntry = Omit<Tables<"period_entries">, "period_type" | "status"> & { period_type: PeriodType; status: PeriodStatus };

type EntryLike = Pick<PeriodEntry, "source_id" | "year" | "period_type" | "period_index" | "emission_kgco2e">;
const TYPES: PeriodType[] = ["monthly", "quarterly", "annual"];

export function frequencyType(source: Pick<EmissionSource, "monitoringFrequency"> | undefined): PeriodType {
  return source?.monitoringFrequency === "mensal" ? "monthly" : source?.monitoringFrequency === "trimestral" ? "quarterly" : "annual";
}

export function periodCount(type: PeriodType) {
  return type === "monthly" ? 12 : type === "quarterly" ? 4 : 1;
}

/**
 * Lançamentos que entram nos totais do monitoramento:
 * - CO₂ biogênico fica de fora, como no inventário;
 * - cada fonte conta em uma única frequência por ano. Depois de trocar de anual para mensal os dois
 *   conjuntos continuam gravados, e somá-los contaria o mesmo consumo duas vezes.
 */
export function countedEntries<T extends EntryLike>(entries: T[], sources: EmissionSource[]): T[] {
  const byId = new Map(sources.filter(s => !s.isBiomass).map(s => [s.id, s]));
  const chosen = new Map<string, PeriodType>();
  const key = (e: EntryLike) => `${e.source_id}|${e.year}`;
  for (const entry of entries) {
    const source = byId.get(entry.source_id);
    if (!source) continue;
    const current = chosen.get(key(entry));
    const preferred = frequencyType(source);
    if (!current || entry.period_type === preferred || (current !== preferred && TYPES.indexOf(entry.period_type) < TYPES.indexOf(current))) {
      chosen.set(key(entry), entry.period_type);
    }
  }
  return entries.filter(e => chosen.get(key(e)) === e.period_type);
}

/** tCO₂e por mês (12 posições); trimestre e ano são divididos igualmente entre os seus meses. */
export function monthlyTonnes(entries: EntryLike[]): number[] {
  const months: number[] = Array(12).fill(0);
  for (const entry of entries) {
    const span = 12 / periodCount(entry.period_type);
    const start = (entry.period_index - 1) * span;
    for (let i = start; i < start + span && i < 12; i++) months[i] += entry.emission_kgco2e / 1000 / span;
  }
  return months;
}

/** Variação percentual; null quando não existe base de comparação. */
export function percentChange(current: number, previous: number): number | null {
  return previous === 0 ? null : ((current - previous) / Math.abs(previous)) * 100;
}
