import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

export interface ProductionRecord {
  id: string;
  year: number;
  volume: number;
  unit: string;
  description: string;
}

export function useProductionData() {
  const [production, setProduction] = useState<ProductionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const { data, error } = await supabase
        .from("production_data")
        .select("*")
        .order("year", { ascending: true });
      if (error) {
        console.error("Error loading production data:", error);
      } else if (data) {
        setProduction(data as ProductionRecord[]);
      }
      setLoading(false);
    }
    load();
  }, []);

  const upsertProduction = useCallback(async (record: Omit<ProductionRecord, "id"> & { id?: string }) => {
    // Try upsert by year
    const { data, error } = await supabase
      .from("production_data")
      .upsert(
        { year: record.year, volume: record.volume, unit: record.unit, description: record.description },
        { onConflict: "year" }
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
  }, []);

  const removeProduction = useCallback(async (id: string) => {
    const { error } = await supabase.from("production_data").delete().eq("id", id);
    if (error) {
      toast({ title: "Erro ao remover dados de produção", variant: "destructive" });
      return;
    }
    setProduction(prev => prev.filter(p => p.id !== id));
  }, []);

  return { production, loading: loading, upsertProduction, removeProduction };
}
