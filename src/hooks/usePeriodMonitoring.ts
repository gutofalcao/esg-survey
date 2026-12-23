import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useOrganization } from "@/contexts/OrganizationContext";
import { toast } from "@/hooks/use-toast";
import { fetchAll } from "@/lib/fetchAll";
import type { PeriodEntry, PeriodStatus, PeriodType } from "@/lib/periodMath";
import { ACTIVE_STAMP, cancelStamp } from "@/lib/softDelete";

export type { PeriodEntry, PeriodStatus, PeriodType } from "@/lib/periodMath";
export type MonthlyTarget = Tables<"monthly_targets">;

export interface PeriodEntryInput {
  source_id: string;
  period_type: PeriodType;
  period_index: number;
  activity_value: number;
  emission_kgco2e: number;
  notes: string;
}

export const MONTH_LABELS = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];

export function periodLabel(type: PeriodType, idx: number) {
  if (type === "monthly") return MONTH_LABELS[idx - 1] ?? `M${idx}`;
  if (type === "quarterly") return `T${idx}`;
  return "Anual";
}

function failed(title: string, description = "Confira sua conexão e sua permissão e tente novamente."): false {
  toast({ title, description, variant: "destructive" });
  return false;
}

/** Lançamentos do ano escolhido e do anterior (usado nas comparações), com as metas mensais do ano. */
export function usePeriodMonitoring(year: number) {
  const { currentOrgId } = useOrganization();
  const [rows, setRows] = useState<PeriodEntry[]>([]);
  const [targets, setTargets] = useState<MonthlyTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  // Só a resposta do pedido mais recente vale: trocar de empresa ou de ano rápido não mistura dados.
  const request = useRef(0);

  const reload = useCallback(async () => {
    const current = ++request.current;
    if (!currentOrgId) { setRows([]); setTargets([]); setLoadError(false); setLoading(false); return; }
    setLoading(true);
    try {
      const [entryRows, targetRows] = await Promise.all([
        fetchAll((from, to) => supabase.from("period_entries").select("*").eq("organization_id", currentOrgId).is("deleted_at", null)
          .in("year", [year - 1, year]).order("period_index").order("id").range(from, to)),
        fetchAll((from, to) => supabase.from("monthly_targets").select("*").eq("organization_id", currentOrgId).eq("year", year).order("updated_at").order("id").range(from, to)),
      ]);
      if (current !== request.current) return;
      setRows(entryRows as PeriodEntry[]);
      setTargets(targetRows);
      setLoadError(false);
    } catch (error) {
      if (current !== request.current) return;
      console.error("Error loading period entries:", error);
      setRows([]); setTargets([]); setLoadError(true);
    }
    setLoading(false);
  }, [currentOrgId, year]);

  useEffect(() => {
    const latest = request;
    reload();
    return () => { latest.current++; };
  }, [reload]);

  /** Uma alteração sempre devolve o lançamento para rascunho, para passar de novo pela revisão. */
  const upsertEntry = useCallback(async (input: PeriodEntryInput): Promise<boolean> => {
    if (!currentOrgId) return false;
    const { data, error } = await supabase.from("period_entries")
      .upsert({ ...ACTIVE_STAMP, ...input, organization_id: currentOrgId, year, status: "draft" }, { onConflict: "source_id,year,period_type,period_index" })
      .select("id");
    if (error || !data.length) return failed("Não foi possível salvar o lançamento", "Um período fechado precisa ser reaberto antes de mudar. Confira também sua permissão e sua conexão.");
    await reload();
    return true;
  }, [currentOrgId, year, reload]);

  const setEntryStatus = useCallback(async (id: string, status: PeriodStatus): Promise<boolean> => {
    const now = new Date().toISOString();
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id ?? null;
    const stamp = status === "review" ? { submitted_by: uid, submitted_at: now }
      : status === "closed" ? { reviewed_by: uid, reviewed_at: now, closed_by: uid, closed_at: now }
      : { closed_by: null, closed_at: null };
    const { data, error } = await supabase.from("period_entries").update({ status, ...stamp }).eq("id", id).select("id");
    if (error || !data.length) return failed("Não foi possível mudar a situação do período");
    await reload();
    return true;
  }, [reload]);

  const deleteEntry = useCallback(async (id: string): Promise<boolean> => {
    const { data, error } = await supabase.from("period_entries").update(await cancelStamp()).eq("id", id).select("id");
    if (error || !data.length) return failed("Não foi possível cancelar o lançamento");
    await reload();
    return true;
  }, [reload]);

  const saveMonthlyTargets = useCallback(async (scope: number | null, values: { month: number; target_tco2e: number }[]): Promise<boolean> => {
    if (!currentOrgId) return false;
    // A meta "total" tem escopo nulo, que o banco não trata como repetido: atualiza pelo id a que já existe.
    const existing = new Map(targets.filter(t => t.scope === scope).map(t => [t.month, t.id]));
    const results = await Promise.all(values.map(({ month, target_tco2e }) => {
      const id = existing.get(month);
      return id
        ? supabase.from("monthly_targets").update({ target_tco2e }).eq("id", id).select("id")
        : supabase.from("monthly_targets").insert({ organization_id: currentOrgId, year, month, scope, target_tco2e }).select("id");
    }));
    await reload();
    const missed = results.filter(r => r.error || !r.data?.length).length;
    return missed ? failed(`${missed} de ${values.length} meta(s) não salva(s)`) : true;
  }, [currentOrgId, year, reload, targets]);

  return {
    entries: rows.filter(e => e.year === year), previousEntries: rows.filter(e => e.year === year - 1),
    targets, loading, loadError, reload, upsertEntry, setEntryStatus, deleteEntry, saveMonthlyTargets,
  };
}
