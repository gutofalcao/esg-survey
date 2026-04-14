import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { EmissionSource, ReductionAction, ReductionTarget, CompanyInfo, defaultCompanyInfo, defaultEmissionSources, defaultReductionActions, defaultTargets } from "@/data/ghgData";
import { toast } from "@/hooks/use-toast";
import type { Json } from "@/integrations/supabase/types";

// ---- Converters ----

function sourceToDb(s: EmissionSource) {
  return {
    id: s.id,
    scope: s.scope,
    category_id: s.categoryId,
    source: s.source,
    description: s.description,
    gas: s.gas,
    input_unit: s.inputUnit,
    emission_factor: s.emissionFactor,
    emission_factor_unit: s.emissionFactorUnit,
    gwp: s.gwp,
    years: s.years as unknown as Json,
    is_biomass: s.isBiomass,
    methodology: s.methodology,
  };
}

function dbToSource(row: any): EmissionSource {
  return {
    id: row.id,
    scope: row.scope as 1 | 2 | 3,
    categoryId: row.category_id,
    source: row.source,
    description: row.description,
    gas: row.gas,
    inputUnit: row.input_unit,
    emissionFactor: row.emission_factor,
    emissionFactorUnit: row.emission_factor_unit,
    gwp: row.gwp,
    years: row.years as Record<number, { activityData: number; emission: number }>,
    isBiomass: row.is_biomass,
    methodology: row.methodology,
  };
}

function actionToDb(a: ReductionAction) {
  return {
    id: a.id,
    title: a.title,
    description: a.description,
    scope: a.scope,
    category_id: a.categoryId,
    estimated_reduction: a.estimatedReduction,
    status: a.status,
    deadline: a.deadline,
    responsible: a.responsible,
    investment_brl: a.investmentBRL,
  };
}

function dbToAction(row: any): ReductionAction {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    scope: row.scope as 1 | 2 | 3,
    categoryId: row.category_id,
    estimatedReduction: row.estimated_reduction,
    status: row.status as ReductionAction["status"],
    deadline: row.deadline,
    responsible: row.responsible,
    investmentBRL: row.investment_brl,
  };
}

function targetToDb(t: ReductionTarget) {
  return {
    id: t.id,
    scope: t.scope,
    base_year: t.baseYear,
    target_year: t.targetYear,
    reduction_percent: t.reductionPercent,
    type: t.type,
    intensity_metric: t.intensityMetric || null,
  };
}

function dbToTarget(row: any): ReductionTarget {
  return {
    id: row.id,
    scope: row.scope as 1 | 2 | 3,
    baseYear: row.base_year,
    targetYear: row.target_year,
    reductionPercent: row.reduction_percent,
    type: row.type as "absoluta" | "intensidade",
    intensityMetric: row.intensity_metric || undefined,
  };
}

function companyToDb(c: CompanyInfo) {
  return {
    name: c.name,
    cnpj: c.cnpj,
    sector: c.sector,
    consolidation_approach: c.consolidationApproach,
    base_year: c.baseYear,
    inventory_years: c.inventoryYears as unknown as Json,
    responsible_person: c.responsiblePerson,
    responsible_email: c.responsibleEmail,
  };
}

function dbToCompany(row: any): CompanyInfo {
  return {
    name: row.name,
    cnpj: row.cnpj,
    sector: row.sector,
    consolidationApproach: row.consolidation_approach,
    baseYear: row.base_year,
    inventoryYears: row.inventory_years as number[],
    responsiblePerson: row.responsible_person,
    responsibleEmail: row.responsible_email,
  };
}

// ---- Hook ----

export function useInventoryData() {
  const [sources, setSources] = useState<EmissionSource[]>([]);
  const [actions, setActions] = useState<ReductionAction[]>([]);
  const [targets, setTargets] = useState<ReductionTarget[]>([]);
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo>(defaultCompanyInfo);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Load all data on mount
  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        // Load sources
        const { data: srcRows } = await supabase.from("emission_sources").select("*");
        if (srcRows && srcRows.length > 0) {
          setSources(srcRows.map(dbToSource));
        } else {
          // Seed defaults
          const inserts = defaultEmissionSources.map(sourceToDb);
          const { data: inserted } = await supabase.from("emission_sources").insert(inserts).select();
          if (inserted) setSources(inserted.map(dbToSource));
        }

        // Load actions
        const { data: actRows } = await supabase.from("reduction_actions").select("*");
        if (actRows && actRows.length > 0) {
          setActions(actRows.map(dbToAction));
        } else {
          const inserts = defaultReductionActions.map(actionToDb);
          const { data: inserted } = await supabase.from("reduction_actions").insert(inserts).select();
          if (inserted) setActions(inserted.map(dbToAction));
        }

        // Load targets
        const { data: tgtRows } = await supabase.from("reduction_targets").select("*");
        if (tgtRows && tgtRows.length > 0) {
          setTargets(tgtRows.map(dbToTarget));
        } else {
          const inserts = defaultTargets.map(targetToDb);
          const { data: inserted } = await supabase.from("reduction_targets").insert(inserts).select();
          if (inserted) setTargets(inserted.map(dbToTarget));
        }

        // Load company info
        const { data: compRows } = await supabase.from("company_info").select("*").limit(1);
        if (compRows && compRows.length > 0) {
          setCompanyInfo(dbToCompany(compRows[0]));
          setCompanyId(compRows[0].id);
        } else {
          const { data: inserted } = await supabase.from("company_info").insert(companyToDb(defaultCompanyInfo)).select();
          if (inserted && inserted[0]) {
            setCompanyId(inserted[0].id);
          }
        }
      } catch (err) {
        console.error("Error loading data:", err);
        toast({ title: "Erro ao carregar dados", variant: "destructive" });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  // ---- Sources ----
  const addSource = useCallback(async (source: EmissionSource) => {
    const { data, error } = await supabase.from("emission_sources").insert(sourceToDb(source)).select();
    if (error) { toast({ title: "Erro ao salvar fonte", variant: "destructive" }); return; }
    if (data) setSources(prev => [...prev, dbToSource(data[0])]);
  }, []);

  const updateSource = useCallback(async (source: EmissionSource) => {
    const { error } = await supabase.from("emission_sources").update(sourceToDb(source)).eq("id", source.id);
    if (error) { toast({ title: "Erro ao atualizar fonte", variant: "destructive" }); return; }
    setSources(prev => prev.map(s => s.id === source.id ? source : s));
  }, []);

  const removeSource = useCallback(async (id: string) => {
    const { error } = await supabase.from("emission_sources").delete().eq("id", id);
    if (error) { toast({ title: "Erro ao remover fonte", variant: "destructive" }); return; }
    setSources(prev => prev.filter(s => s.id !== id));
  }, []);

  // ---- Actions ----
  const addAction = useCallback(async (action: ReductionAction) => {
    const { data, error } = await supabase.from("reduction_actions").insert(actionToDb(action)).select();
    if (error) { toast({ title: "Erro ao salvar ação", variant: "destructive" }); return; }
    if (data) setActions(prev => [...prev, dbToAction(data[0])]);
  }, []);

  const updateAction = useCallback(async (action: ReductionAction) => {
    const { error } = await supabase.from("reduction_actions").update(actionToDb(action)).eq("id", action.id);
    if (error) { toast({ title: "Erro ao atualizar ação", variant: "destructive" }); return; }
    setActions(prev => prev.map(a => a.id === action.id ? action : a));
  }, []);

  const removeAction = useCallback(async (id: string) => {
    const { error } = await supabase.from("reduction_actions").delete().eq("id", id);
    if (error) { toast({ title: "Erro ao remover ação", variant: "destructive" }); return; }
    setActions(prev => prev.filter(a => a.id !== id));
  }, []);

  // ---- Targets ----
  const addTarget = useCallback(async (target: ReductionTarget) => {
    const { data, error } = await supabase.from("reduction_targets").insert(targetToDb(target)).select();
    if (error) { toast({ title: "Erro ao salvar meta", variant: "destructive" }); return; }
    if (data) setTargets(prev => [...prev, dbToTarget(data[0])]);
  }, []);

  const updateTarget = useCallback(async (target: ReductionTarget) => {
    const { error } = await supabase.from("reduction_targets").update(targetToDb(target)).eq("id", target.id);
    if (error) { toast({ title: "Erro ao atualizar meta", variant: "destructive" }); return; }
    setTargets(prev => prev.map(t => t.id === target.id ? target : t));
  }, []);

  const removeTarget = useCallback(async (id: string) => {
    const { error } = await supabase.from("reduction_targets").delete().eq("id", id);
    if (error) { toast({ title: "Erro ao remover meta", variant: "destructive" }); return; }
    setTargets(prev => prev.filter(t => t.id !== id));
  }, []);

  // ---- Company Info ----
  const saveCompanyInfo = useCallback(async (info: CompanyInfo) => {
    if (companyId) {
      const { error } = await supabase.from("company_info").update(companyToDb(info)).eq("id", companyId);
      if (error) { toast({ title: "Erro ao salvar organização", variant: "destructive" }); return; }
    }
    setCompanyInfo(info);
  }, [companyId]);

  return {
    sources, actions, targets, companyInfo, loading,
    addSource, updateSource, removeSource,
    addAction, updateAction, removeAction,
    addTarget, updateTarget, removeTarget,
    saveCompanyInfo,
  };
}
