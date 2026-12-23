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
  const [loadError, setLoadError] = useState(false);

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
        setProduction([]);
        setLoadError(true);
      } else if (data) {
        setLoadError(false);
        setProduction(data as ProductionRecord[]);
      }
      setLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, [currentOrgId]);

  const upsertProduction = useCallback(async (record: Omit<ProductionRecord, "id"> & { id?: string }): Promise<boolean> => {
    if (!currentOrgId) return false;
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
    if (error || !data.length) {
      toast({ title: "Não foi possível salvar a produção", description: "Confira sua permissão e tente novamente.", variant: "destructive" });
      return false;
    }
    setProduction(prev => [...prev.filter(p => p.year !== record.year), data[0]].sort((a, b) => a.year - b.year));
    return true;
  }, [currentOrgId]);

  const removeProduction = useCallback(async (id: string): Promise<boolean> => {
    const { data, error } = await supabase.from("production_data").update(await cancelStamp()).eq("id", id).select("id");
    if (error || !data.length) {
      toast({ title: "Não foi possível cancelar a produção", variant: "destructive" });
      return false;
    }
    setProduction(prev => prev.filter(p => p.id !== id));
    return true;
  }, []);

  return { production, loading, loadError, upsertProduction, removeProduction };
}
