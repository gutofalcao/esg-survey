import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useOrganization } from "@/contexts/OrganizationContext";
import { toast } from "@/hooks/use-toast";
import { ACTIVE_STAMP, cancelStamp } from "@/lib/softDelete";

export type PeriodType = "monthly" | "quarterly" | "annual";
export type PeriodStatus = "draft" | "review" | "closed";

export interface PeriodEntry {
  id: string;
  organization_id: string;
  source_id: string;
  year: number;
  period_type: PeriodType;
  period_index: number;
  activity_value: number;
  emission_kgco2e: number;
  status: PeriodStatus;
  notes: string;
  submitted_by: string | null;
  submitted_at: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  closed_by: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MonthlyTarget {
  id: string;
  organization_id: string;
  year: number;
  month: number;
  scope: number | null;
  target_tco2e: number;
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

export function periodCount(type: PeriodType) {
  return type === "monthly" ? 12 : type === "quarterly" ? 4 : 1;
}

export function usePeriodMonitoring(year: number) {
  const { currentOrgId } = useOrganization();
  const [entries, setEntries] = useState<PeriodEntry[]>([]);
  const [targets, setTargets] = useState<MonthlyTarget[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!currentOrgId) {
      setEntries([]); setTargets([]); setLoading(false); return;
    }
    setLoading(true);
    const [entriesRes, targetsRes] = await Promise.all([
      (supabase as any).from("period_entries")
        .select("*")
        .eq("organization_id", currentOrgId)
        .is("deleted_at", null)
        .eq("year", year)
        .order("period_index", { ascending: true }),
      (supabase as any).from("monthly_targets")
        .select("*")
        .eq("organization_id", currentOrgId)
        .eq("year", year),
    ]);
    setEntries((entriesRes.data || []) as PeriodEntry[]);
    setTargets((targetsRes.data || []) as MonthlyTarget[]);
    setLoading(false);
  }, [currentOrgId, year]);

  useEffect(() => { reload(); }, [reload]);

  const upsertEntry = useCallback(async (input: {
    source_id: string;
    period_type: PeriodType;
    period_index: number;
    activity_value: number;
    emission_kgco2e: number;
    notes?: string;
    status?: PeriodStatus;
  }) => {
    if (!currentOrgId) return;
    const payload = {
      ...ACTIVE_STAMP,
      organization_id: currentOrgId,
      source_id: input.source_id,
      year,
      period_type: input.period_type,
      period_index: input.period_index,
      activity_value: input.activity_value,
      emission_kgco2e: input.emission_kgco2e,
      notes: input.notes ?? "",
      status: input.status ?? "draft",
    };
    const { error } = await (supabase as any)
      .from("period_entries")
      .upsert(payload, { onConflict: "source_id,year,period_type,period_index" });
    if (error) { toast({ title: "Erro ao salvar lançamento", description: error.message, variant: "destructive" }); return; }
    await reload();
  }, [currentOrgId, year, reload]);

  const setEntryStatus = useCallback(async (id: string, status: PeriodStatus) => {
    const stamp = new Date().toISOString();
    const userRes = await supabase.auth.getUser();
    const uid = userRes.data.user?.id ?? null;
    const patch: Record<string, unknown> = { status };
    if (status === "review") { patch.submitted_by = uid; patch.submitted_at = stamp; }
    if (status === "closed") { patch.closed_by = uid; patch.closed_at = stamp; }
    const { error } = await (supabase as any).from("period_entries").update(patch).eq("id", id);
    if (error) { toast({ title: "Erro ao atualizar status", description: error.message, variant: "destructive" }); return; }
    await reload();
  }, [reload]);

  const deleteEntry = useCallback(async (id: string) => {
    const { error } = await (supabase as any).from("period_entries").update(await cancelStamp()).eq("id", id);
    if (error) { toast({ title: "Erro ao cancelar", description: error.message, variant: "destructive" }); return; }
    await reload();
  }, [reload]);

  const upsertMonthlyTarget = useCallback(async (month: number, scope: number | null, target_tco2e: number) => {
    if (!currentOrgId) return;
    const { error } = await (supabase as any)
      .from("monthly_targets")
      .upsert(
        { organization_id: currentOrgId, year, month, scope, target_tco2e },
        { onConflict: "organization_id,year,month,scope" }
      );
    if (error) { toast({ title: "Erro ao salvar meta", description: error.message, variant: "destructive" }); return; }
    await reload();
  }, [currentOrgId, year, reload]);

  return { entries, targets, loading, reload, upsertEntry, setEntryStatus, deleteEntry, upsertMonthlyTarget };
}
