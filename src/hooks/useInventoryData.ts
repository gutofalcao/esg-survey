import { useEffect, useState, useCallback, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { EmissionSource, ReductionAction, ReductionTarget, CompanyInfo } from "@/data/ghgData";
import { toast } from "@/hooks/use-toast";
import type { Json } from "@/integrations/supabase/types";
import { useOrganization } from "@/contexts/OrganizationContext";
import { cancelStamp } from "@/lib/softDelete";
import { normalizeLegacyScope2Sources } from "@/lib/scope2";
import { useReferenceData } from "@/hooks/useReferenceData";

// ---- Converters ----

function sourceToDb(s: EmissionSource, orgId: string) {
  return {
    id: s.id,
    organization_id: orgId,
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
    monitoringFrequency: row.monitoring_frequency ?? "anual",
  };
}

function actionToDb(a: ReductionAction, orgId: string) {
  return {
    id: a.id,
    organization_id: orgId,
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

function targetToDb(t: ReductionTarget, orgId: string) {
  return {
    id: t.id,
    organization_id: orgId,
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

// ---- Hook ----

export function useInventoryData() {
  const { currentOrg, currentOrgId, refreshOrgs } = useOrganization();
  const { sinFactors, loading: referenceLoading } = useReferenceData();

  const [sources, setSources] = useState<EmissionSource[]>([]);
  const [actions, setActions] = useState<ReductionAction[]>([]);
  const [targets, setTargets] = useState<ReductionTarget[]>([]);
  const [loading, setLoading] = useState(true);

  // Build companyInfo from current organization
  const companyInfo: CompanyInfo = currentOrg
    ? {
        name: currentOrg.name,
        cnpj: currentOrg.cnpj,
        sector: currentOrg.sector,
        consolidationApproach: currentOrg.consolidation_approach as CompanyInfo["consolidationApproach"],
        baseYear: currentOrg.base_year,
        inventoryYears: currentOrg.inventory_years,
        responsiblePerson: currentOrg.responsible_person,
        responsibleEmail: currentOrg.responsible_email,
        logoPath: currentOrg.logo_path ?? null,
      }
    : {
        name: "",
        cnpj: "",
        sector: "",
        consolidationApproach: "controle_operacional",
        baseYear: new Date().getFullYear(),
        inventoryYears: [],
        responsiblePerson: "",
        responsibleEmail: "",
      };

  useEffect(() => {
    if (!currentOrgId) {
      setSources([]);
      setActions([]);
      setTargets([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [{ data: srcRows }, { data: actRows }, { data: tgtRows }] = await Promise.all([
          supabase.from("emission_sources").select("*").eq("organization_id", currentOrgId).is("deleted_at", null),
          supabase.from("reduction_actions").select("*").eq("organization_id", currentOrgId).is("deleted_at", null),
          supabase.from("reduction_targets").select("*").eq("organization_id", currentOrgId).is("deleted_at", null),
        ]);
        if (cancelled) return;
        setSources((srcRows || []).map(dbToSource));
        setActions((actRows || []).map(dbToAction));
        setTargets((tgtRows || []).map(dbToTarget));
      } catch (err) {
        console.error("Error loading data:", err);
        toast({ title: "Erro ao carregar dados", variant: "destructive" });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [currentOrgId]);

  // ---- Sources ----
  const addSource = useCallback(async (source: EmissionSource) => {
    if (!currentOrgId) return;
    const { data, error } = await supabase.from("emission_sources").insert(sourceToDb(source, currentOrgId)).select();
    if (error) { toast({ title: "Erro ao salvar fonte", variant: "destructive" }); return; }
    if (data) setSources(prev => [...prev, dbToSource(data[0])]);
  }, [currentOrgId]);

  const updateSource = useCallback(async (source: EmissionSource) => {
    if (!currentOrgId) return;
    const { error } = await supabase.from("emission_sources").update(sourceToDb(source, currentOrgId)).eq("id", source.id);
    if (error) { toast({ title: "Erro ao atualizar fonte", variant: "destructive" }); return; }
    setSources(prev => prev.map(s => s.id === source.id ? source : s));
  }, [currentOrgId]);

  const removeSource = useCallback(async (id: string) => {
    const { error } = await supabase.from("emission_sources").update(await cancelStamp()).eq("id", id);
    if (error) { toast({ title: "Erro ao cancelar fonte", variant: "destructive" }); return; }
    setSources(prev => prev.filter(s => s.id !== id));
  }, []);

  // ---- Actions ----
  const addAction = useCallback(async (action: ReductionAction) => {
    if (!currentOrgId) return;
    const { data, error } = await supabase.from("reduction_actions").insert(actionToDb(action, currentOrgId)).select();
    if (error) { toast({ title: "Erro ao salvar ação", variant: "destructive" }); return; }
    if (data) setActions(prev => [...prev, dbToAction(data[0])]);
  }, [currentOrgId]);

  const updateAction = useCallback(async (action: ReductionAction) => {
    if (!currentOrgId) return;
    const { error } = await supabase.from("reduction_actions").update(actionToDb(action, currentOrgId)).eq("id", action.id);
    if (error) { toast({ title: "Erro ao atualizar ação", variant: "destructive" }); return; }
    setActions(prev => prev.map(a => a.id === action.id ? action : a));
  }, [currentOrgId]);

  const removeAction = useCallback(async (id: string) => {
    const { error } = await supabase.from("reduction_actions").update(await cancelStamp()).eq("id", id);
    if (error) { toast({ title: "Erro ao cancelar ação", variant: "destructive" }); return; }
    setActions(prev => prev.filter(a => a.id !== id));
  }, []);

  // ---- Targets ----
  const addTarget = useCallback(async (target: ReductionTarget) => {
    if (!currentOrgId) return;
    const { data, error } = await supabase.from("reduction_targets").insert(targetToDb(target, currentOrgId)).select();
    if (error) { toast({ title: "Erro ao salvar meta", variant: "destructive" }); return; }
    if (data) setTargets(prev => [...prev, dbToTarget(data[0])]);
  }, [currentOrgId]);

  const updateTarget = useCallback(async (target: ReductionTarget) => {
    if (!currentOrgId) return;
    const { error } = await supabase.from("reduction_targets").update(targetToDb(target, currentOrgId)).eq("id", target.id);
    if (error) { toast({ title: "Erro ao atualizar meta", variant: "destructive" }); return; }
    setTargets(prev => prev.map(t => t.id === target.id ? target : t));
  }, [currentOrgId]);

  const removeTarget = useCallback(async (id: string) => {
    const { error } = await supabase.from("reduction_targets").update(await cancelStamp()).eq("id", id);
    if (error) { toast({ title: "Erro ao cancelar meta", variant: "destructive" }); return; }
    setTargets(prev => prev.filter(t => t.id !== id));
  }, []);

  // ---- Company Info (= Organization) ----
  const saveCompanyInfo = useCallback(async (info: CompanyInfo) => {
    if (!currentOrgId) return;
    const { error } = await supabase.from("organizations").update({
      name: info.name,
      cnpj: info.cnpj,
      sector: info.sector,
      consolidation_approach: info.consolidationApproach,
      base_year: info.baseYear,
      inventory_years: info.inventoryYears as unknown as Json,
      responsible_person: info.responsiblePerson,
      responsible_email: info.responsibleEmail,
    }).eq("id", currentOrgId);
    if (error) { toast({ title: "Erro ao salvar organização", variant: "destructive" }); return; }
    await refreshOrgs();
  }, [currentOrgId, refreshOrgs]);

  const normalizedSources = useMemo(() => normalizeLegacyScope2Sources(sources, sinFactors), [sources, sinFactors]);

  return {
    sources: normalizedSources, actions, targets, companyInfo, loading: loading || referenceLoading,
    addSource, updateSource, removeSource,
    addAction, updateAction, removeAction,
    addTarget, updateTarget, removeTarget,
    saveCompanyInfo,
  };
}
