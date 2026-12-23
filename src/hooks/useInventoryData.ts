import { useEffect, useState, useCallback, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { EmissionSource, ReductionAction, ReductionTarget, CompanyInfo } from "@/data/ghgData";
import { toast } from "@/hooks/use-toast";
import type { Json, Tables } from "@/integrations/supabase/types";
import { fetchAll } from "@/lib/fetchAll";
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

function dbToSource(row: Tables<"emission_sources">): EmissionSource {
  return {
    id: row.id,
    scope: row.scope as 1 | 2 | 3,
    categoryId: row.category_id,
    source: row.source,
    description: row.description,
    gas: row.gas as EmissionSource["gas"],
    inputUnit: row.input_unit,
    emissionFactor: row.emission_factor,
    emissionFactorUnit: row.emission_factor_unit,
    gwp: row.gwp,
    years: (row.years ?? {}) as unknown as EmissionSource["years"],
    isBiomass: row.is_biomass,
    methodology: row.methodology,
    monitoringFrequency: (row.monitoring_frequency ?? "anual") as EmissionSource["monitoringFrequency"],
    updatedAt: row.updated_at,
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

function dbToAction(row: Tables<"reduction_actions">): ReductionAction {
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

function dbToTarget(row: Tables<"reduction_targets">): ReductionTarget {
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

function failed(title: string, description = "Nada foi alterado. Confira sua conexão e sua permissão e tente novamente."): false {
  toast({ title, description, variant: "destructive" });
  return false;
}

// ---- Hook ----

export function useInventoryData() {
  const { currentOrg, currentOrgId, refreshOrgs } = useOrganization();
  const { sinFactors, loading: referenceLoading, error: referenceError, reload: reloadReference } = useReferenceData();

  const [sources, setSources] = useState<EmissionSource[]>([]);
  const [actions, setActions] = useState<ReductionAction[]>([]);
  const [targets, setTargets] = useState<ReductionTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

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

  const load = useCallback(async (isCancelled: () => boolean = () => false) => {
    if (!currentOrgId) {
      setSources([]); setActions([]); setTargets([]); setLoadError(false); setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [srcRows, actRows, tgtRows] = await Promise.all([
        fetchAll((from, to) => supabase.from("emission_sources").select("*").eq("organization_id", currentOrgId).is("deleted_at", null).order("created_at").order("id").range(from, to)),
        fetchAll((from, to) => supabase.from("reduction_actions").select("*").eq("organization_id", currentOrgId).is("deleted_at", null).order("created_at").order("id").range(from, to)),
        fetchAll((from, to) => supabase.from("reduction_targets").select("*").eq("organization_id", currentOrgId).is("deleted_at", null).order("created_at").order("id").range(from, to)),
      ]);
      if (isCancelled()) return;
      setSources(srcRows.map(dbToSource));
      setActions(actRows.map(dbToAction));
      setTargets(tgtRows.map(dbToTarget));
      setLoadError(false);
    } catch (err) {
      if (isCancelled()) return;
      console.error("Error loading data:", err);
      // Um inventário que não carregou nunca pode aparecer como inventário vazio.
      setSources([]); setActions([]); setTargets([]); setLoadError(true);
    } finally {
      if (!isCancelled()) setLoading(false);
    }
  }, [currentOrgId]);

  useEffect(() => {
    let cancelled = false;
    load(() => cancelled);
    return () => { cancelled = true; };
  }, [load]);

  // Toda gravação devolve true somente quando o banco confirma a linha: uma escrita barrada por
  // permissão não gera erro, apenas não altera nenhum registro.

  // ---- Sources ----
  const addSource = useCallback(async (added: EmissionSource | EmissionSource[]): Promise<boolean> => {
    if (!currentOrgId) return false;
    const list = Array.isArray(added) ? added : [added];
    const { data, error } = await supabase.from("emission_sources").insert(list.map(s => sourceToDb(s, currentOrgId))).select();
    if (error || data.length !== list.length) return failed("Não foi possível salvar a fonte");
    setSources(prev => [...prev, ...data.map(dbToSource)]);
    return true;
  }, [currentOrgId]);

  const updateSource = useCallback(async (source: EmissionSource): Promise<boolean> => {
    if (!currentOrgId) return false;
    let query = supabase.from("emission_sources").update(sourceToDb(source, currentOrgId)).eq("id", source.id).is("deleted_at", null);
    if (source.updatedAt) query = query.eq("updated_at", source.updatedAt);
    const { data, error } = await query.select();
    if (error) return failed("Não foi possível atualizar a fonte");
    if (!data.length) return failed("Fonte não atualizada", "Ela foi alterada por outra pessoa ou você não tem permissão. Recarregue a página e tente de novo.");
    setSources(prev => prev.map(s => s.id === source.id ? dbToSource(data[0]) : s));
    return true;
  }, [currentOrgId]);

  const removeSource = useCallback(async (id: string | string[]): Promise<boolean> => {
    const ids = Array.isArray(id) ? id : [id];
    const { data, error } = await supabase.from("emission_sources").update(await cancelStamp()).in("id", ids).select("id");
    if (error || data.length !== ids.length) return failed("Não foi possível cancelar a fonte");
    setSources(prev => prev.filter(s => !ids.includes(s.id)));
    return true;
  }, []);

  /** Frequência de monitoramento é gravada à parte para não mexer nos dados do inventário. */
  const updateFrequency = useCallback(async (id: string, frequency: NonNullable<EmissionSource["monitoringFrequency"]>): Promise<boolean> => {
    const { data, error } = await supabase.from("emission_sources").update({ monitoring_frequency: frequency }).eq("id", id).select();
    if (error || !data.length) return failed("Não foi possível alterar a frequência");
    setSources(prev => prev.map(s => s.id === id ? dbToSource(data[0]) : s));
    return true;
  }, []);

  // ---- Actions ----
  const addAction = useCallback(async (action: ReductionAction): Promise<boolean> => {
    if (!currentOrgId) return false;
    const { data, error } = await supabase.from("reduction_actions").insert(actionToDb(action, currentOrgId)).select();
    if (error || !data.length) return failed("Não foi possível salvar a ação");
    setActions(prev => [...prev, dbToAction(data[0])]);
    return true;
  }, [currentOrgId]);

  const updateAction = useCallback(async (action: ReductionAction): Promise<boolean> => {
    if (!currentOrgId) return false;
    const { data, error } = await supabase.from("reduction_actions").update(actionToDb(action, currentOrgId)).eq("id", action.id).select();
    if (error || !data.length) return failed("Não foi possível atualizar a ação");
    setActions(prev => prev.map(a => a.id === action.id ? dbToAction(data[0]) : a));
    return true;
  }, [currentOrgId]);

  const removeAction = useCallback(async (id: string): Promise<boolean> => {
    const { data, error } = await supabase.from("reduction_actions").update(await cancelStamp()).eq("id", id).select("id");
    if (error || !data.length) return failed("Não foi possível cancelar a ação");
    setActions(prev => prev.filter(a => a.id !== id));
    return true;
  }, []);

  // ---- Targets ----
  const addTarget = useCallback(async (target: ReductionTarget): Promise<boolean> => {
    if (!currentOrgId) return false;
    const { data, error } = await supabase.from("reduction_targets").insert(targetToDb(target, currentOrgId)).select();
    if (error || !data.length) return failed("Não foi possível salvar a meta");
    setTargets(prev => [...prev, dbToTarget(data[0])]);
    return true;
  }, [currentOrgId]);

  const updateTarget = useCallback(async (target: ReductionTarget): Promise<boolean> => {
    if (!currentOrgId) return false;
    const { data, error } = await supabase.from("reduction_targets").update(targetToDb(target, currentOrgId)).eq("id", target.id).select();
    if (error || !data.length) return failed("Não foi possível atualizar a meta");
    setTargets(prev => prev.map(t => t.id === target.id ? dbToTarget(data[0]) : t));
    return true;
  }, [currentOrgId]);

  const removeTarget = useCallback(async (id: string): Promise<boolean> => {
    const { data, error } = await supabase.from("reduction_targets").update(await cancelStamp()).eq("id", id).select("id");
    if (error || !data.length) return failed("Não foi possível cancelar a meta");
    setTargets(prev => prev.filter(t => t.id !== id));
    return true;
  }, []);

  // ---- Company Info (= Organization) ----
  const saveCompanyInfo = useCallback(async (info: CompanyInfo): Promise<boolean> => {
    if (!currentOrgId) return false;
    const { data, error } = await supabase.from("organizations").update({
      name: info.name.trim(),
      cnpj: info.cnpj.trim(),
      sector: info.sector.trim(),
      consolidation_approach: info.consolidationApproach,
      base_year: info.baseYear,
      inventory_years: info.inventoryYears,
      responsible_person: info.responsiblePerson.trim(),
      responsible_email: info.responsibleEmail.trim(),
    }).eq("id", currentOrgId).select("id");
    if (error || !data.length) return failed("Não foi possível salvar a organização", "Confira sua permissão e tente novamente.");
    await refreshOrgs();
    return true;
  }, [currentOrgId, refreshOrgs]);

  const normalizedSources = useMemo(() => normalizeLegacyScope2Sources(sources, sinFactors), [sources, sinFactors]);

  return {
    sources: normalizedSources, actions, targets, companyInfo, loading: loading || referenceLoading,
    loadError: loadError || referenceError,
    reload: async () => { await Promise.all([load(), reloadReference()]); },
    addSource, updateSource, removeSource, updateFrequency,
    addAction, updateAction, removeAction,
    addTarget, updateTarget, removeTarget,
    saveCompanyInfo,
  };
}
