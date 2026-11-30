import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { useOrganization } from "@/contexts/OrganizationContext";
import { ACTIVE_STAMP, cancelStamp } from "@/lib/softDelete";

export interface ProductionRecord {
  id: string;
  year: number;
  volume: number;
  unit: string;
  description: string;
}

export function useProductionData() {
  const { currentOrgId } = useOrganization();
  const [production, setProduction] = useState<ProductionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentOrgId) {
      setProduction([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    async function load() {
      setLoading(true);
      const { data, error } = await supabase
        .from("production_data")
        .select("*")
        .eq("organization_id", currentOrgId)
        .is("deleted_at", null)
        .order("year", { ascending: true });
      if (cancelled) return;
      if (error) {
        console.error("Error loading production data:", error);
      } else if (data) {
        setProduction(data as ProductionRecord[]);
      }
      setLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, [currentOrgId]);

  const upsertProduction = useCallback(async (record: Omit<ProductionRecord, "id"> & { id?: string }) => {
    if (!currentOrgId) return;
    const { data, error } = await supabase
      .from("production_data")
      .upsert(
        {
          organization_id: currentOrgId,
          year: record.year,
          volume: record.volume,
          unit: record.unit,
          description: record.description,
          ...ACTIVE_STAMP,
        },
        { onConflict: "organization_id,year" }
      )
      .select();
    if (error) {
      toast({ title: "Erro ao salvar dados de produção", variant: "destructive" });
      return;
    }
    if (data) {
      setProduction(prev => {
        const updated = [...prev];
        const idx = updated.findIndex(p => p.year === record.year);
        if (idx >= 0) {
          updated[idx] = data[0] as ProductionRecord;
        } else {
          updated.push(data[0] as ProductionRecord);
          updated.sort((a, b) => a.year - b.year);
        }
        return updated;
      });
    }
  }, [currentOrgId]);

  const removeProduction = useCallback(async (id: string) => {
    const { error } = await supabase.from("production_data").update(await cancelStamp()).eq("id", id);
    if (error) {
      toast({ title: "Erro ao cancelar dados de produção", variant: "destructive" });
      return;
    }
    setProduction(prev => prev.filter(p => p.id !== id));
  }, []);

  return { production, loading, upsertProduction, removeProduction };
}
