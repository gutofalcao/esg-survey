// ========== GHG Protocol - Modelo de Dados Completo ==========
// Baseado no Corporate Standard e Corporate Value Chain (Scope 3) do GHG Protocol
// Referências: SENAI Plataforma GEE Industrial, Carbon Free Brasil, FGV/PBGHGP

// --- Gases de Efeito Estufa (Protocolo de Quioto) ---
export const GHG_GASES = ["CO2", "CH4", "N2O", "HFCs", "PFCs", "SF6", "NF3"] as const;
export type GHGGas = typeof GHG_GASES[number];

// --- Abordagens de consolidação ---
export type ConsolidationApproach = "controle_operacional" | "controle_financeiro" | "participacao_societaria";

// --- Categorias do Escopo 1 (Emissões Diretas) ---
export const SCOPE1_CATEGORIES = [
  { id: "combustao_estacionaria", label: "Combustão Estacionária", description: "Queima de combustíveis em equipamentos fixos (caldeiras, fornos, geradores)" },
  { id: "combustao_movel", label: "Combustão Móvel", description: "Queima de combustíveis em veículos da frota própria" },
  { id: "processos_industriais", label: "Processos Industriais", description: "Emissões de processos físicos ou químicos de produção" },
  { id: "emissoes_fugitivas", label: "Emissões Fugitivas", description: "Vazamentos de gases refrigerantes (HFC), extintores, etc." },
  { id: "agropecuaria", label: "Agropecuária", description: "Fermentação entérica, manejo de dejetos, cultivo de arroz, solos agrícolas" },
  { id: "mudanca_uso_solo", label: "Mudança de Uso do Solo", description: "Alterações no estoque de carbono do solo e biomassa" },
] as const;

// --- Categorias do Escopo 2 (Energia) ---
export const SCOPE2_CATEGORIES = [
  { id: "eletricidade_grid", label: "Eletricidade (Grid/SIN)", description: "Consumo de eletricidade do Sistema Interligado Nacional" },
  { id: "eletricidade_mercado_livre", label: "Eletricidade (Mercado Livre)", description: "Energia adquirida no mercado livre de fontes específicas" },
  { id: "energia_termica", label: "Energia Térmica", description: "Compra de vapor, calor ou resfriamento" },
] as const;

// --- 15 Categorias do Escopo 3 (conforme Corporate Value Chain Standard / PBGHGP) ---
export const SCOPE3_CATEGORIES = [
  // Upstream
  { id: "3.1", label: "1 - Bens e Serviços Comprados", description: "Emissões do ciclo de vida de bens e serviços adquiridos", direction: "upstream" },
  { id: "3.2", label: "2 - Bens de Capital", description: "Emissões da fabricação de bens de capital adquiridos", direction: "upstream" },
  { id: "3.3", label: "3 - Combustível e Energia (não Escopos 1 e 2)", description: "Extração, produção e transporte de combustíveis consumidos", direction: "upstream" },
  { id: "3.4", label: "4 - Transporte e Distribuição (upstream)", description: "Transporte de produtos comprados em veículos de terceiros", direction: "upstream" },
  { id: "3.5", label: "5 - Resíduos Gerados nas Operações", description: "Tratamento e disposição final de resíduos sólidos e efluentes", direction: "upstream" },
  { id: "3.6", label: "6 - Viagens a Negócios", description: "Transporte de funcionários em veículos de terceiros para negócios", direction: "upstream" },
  { id: "3.7", label: "7 - Deslocamento Casa-Trabalho", description: "Deslocamento diário de funcionários em transporte não controlado", direction: "upstream" },
  { id: "3.8", label: "8 - Bens Arrendados (arrendatária)", description: "Operação de bens arrendados pela organização", direction: "upstream" },
  // Downstream
  { id: "3.9", label: "9 - Transporte e Distribuição (downstream)", description: "Transporte de produtos vendidos não pago pela organização", direction: "downstream" },
  { id: "3.10", label: "10 - Processamento de Produtos Vendidos", description: "Processamento de produtos intermediários vendidos", direction: "downstream" },
  { id: "3.11", label: "11 - Uso de Bens e Serviços Vendidos", description: "Emissões do uso final de bens vendidos ao longo da vida útil", direction: "downstream" },
  { id: "3.12", label: "12 - Tratamento de Fim de Vida", description: "Disposição final de produtos vendidos após vida útil", direction: "downstream" },
  { id: "3.13", label: "13 - Bens Arrendados (arrendadora)", description: "Operação de bens de propriedade arrendados a terceiros", direction: "downstream" },
  { id: "3.14", label: "14 - Franquias", description: "Emissões das operações de franquias", direction: "downstream" },
  { id: "3.15", label: "15 - Investimentos", description: "Emissões das operações de investimentos", direction: "downstream" },
] as const;

// --- Unidades de entrada suportadas ---
export const INPUT_UNITS = [
  { id: "L", label: "Litros (L)" },
  { id: "m3", label: "Metros cúbicos (m³)" },
  { id: "kg", label: "Quilogramas (kg)" },
  { id: "t", label: "Toneladas (t)" },
  { id: "kWh", label: "Quilowatt-hora (kWh)" },
  { id: "MWh", label: "Megawatt-hora (MWh)" },
  { id: "km", label: "Quilômetros (km)" },
  { id: "passageiro_km", label: "Passageiro-km" },
  { id: "tkm", label: "Tonelada-km" },
  { id: "unidade", label: "Unidades" },
  { id: "tCO2e", label: "tCO₂e (direto)" },
] as const;

// --- Informações da organização ---
export interface CompanyInfo {
  name: string;
  cnpj: string;
  sector: string;
  consolidationApproach: ConsolidationApproach;
  baseYear: number;
  inventoryYears: number[];
  responsiblePerson: string;
  responsibleEmail: string;
  logoPath?: string | null;
}

// --- Fonte de emissão ---
export interface EmissionSource {
  id: string;
  scope: 1 | 2 | 3;
  categoryId: string;
  source: string;
  description: string;
  gas: GHGGas;
  inputUnit: string;
  emissionFactor: number;
  emissionFactorUnit: string;
  gwp: number;
  years: Record<number, {
    activityData: number;
    emission: number; // tCO2e, calculada em src/lib/emissionMath.ts
    emissionFactor?: number; // fator de localização próprio do ano (ex.: SIN)
    marketEmissionFactor?: number; // fator market-based do mesmo consumo; ausência não significa zero
    marketEmission?: number; // tCO2e pelo método market-based
    marketInstrument?: string; // contrato, fornecedor ou certificado que sustenta o fator de mercado
  }>;
  isBiomass: boolean;
  methodology: string;
  monitoringFrequency?: "mensal" | "trimestral" | "anual";
  updatedAt?: string; // versão lida do banco; evita sobrescrever a edição simultânea de outra pessoa
}

// --- Ação de redução ---
export interface ReductionAction {
  id: string;
  title: string;
  description: string;
  scope: 1 | 2 | 3;
  categoryId: string;
  estimatedReduction: number;
  status: "planejada" | "em andamento" | "concluída";
  deadline: string;
  responsible: string;
  investmentBRL: number;
}

// --- Meta de redução ---
export interface ReductionTarget {
  id: string;
  scope: 1 | 2 | 3;
  baseYear: number;
  targetYear: number;
  reductionPercent: number;
  type: "absoluta" | "intensidade";
  intensityMetric?: string;
}

// ========== Dados Padrão ==========

const currentYear = new Date().getFullYear();
// Janela padrão (apenas para sementes/dados de exemplo). A organização escolhe os anos do inventário em CompanyInfoForm.
export const YEARS = [currentYear - 2, currentYear - 1, currentYear];
// Lista ampla de anos disponíveis para seleção pelo usuário (passado e futuro próximo)
export const ALL_YEARS: number[] = Array.from(
  { length: (currentYear + 5) - 2015 + 1 },
  (_, i) => 2015 + i,
);

export const defaultCompanyInfo: CompanyInfo = {
  name: "",
  cnpj: "",
  sector: "",
  consolidationApproach: "controle_operacional",
  baseYear: YEARS[0],
  inventoryYears: [...YEARS],
  responsiblePerson: "",
  responsibleEmail: "",
};

// GWP padrões: IPCC AR5, 100 anos, sem retroalimentação climática (referência do PBGHGP)
export const DEFAULT_GWP: Record<GHGGas, number> = {
  CO2: 1,
  CH4: 28,
  N2O: 265,
  HFCs: 1300, // HFC-134a; escolha o gás exato no formulário de fugitivas
  PFCs: 6630, // PFC-14 (CF₄)
  SF6: 23500,
  NF3: 16100,
};

// ========== Funções auxiliares ==========

export function getScopeTotal(sources: EmissionSource[], scope: 1 | 2 | 3, year: number): number {
  return sources
    .filter(s => s.scope === scope && !s.isBiomass)
    .reduce((sum, s) => sum + (s.years[year]?.emission || 0), 0);
}

export function getBiomassTotal(sources: EmissionSource[], year: number): number {
  return sources
    .filter(s => s.isBiomass)
    .reduce((sum, s) => sum + (s.years[year]?.emission || 0), 0);
}

export function getTotalEmissions(sources: EmissionSource[], year: number): number {
  return sources
    .filter(s => !s.isBiomass)
    .reduce((sum, s) => sum + (s.years[year]?.emission || 0), 0);
}

export function getVariation(current: number, previous: number): number {
  if (previous === 0) return 0;
  return ((current - previous) / previous) * 100;
}

export function getCategoryLabel(scope: 1 | 2 | 3, categoryId: string): string {
  if (scope === 1) return SCOPE1_CATEGORIES.find(c => c.id === categoryId)?.label || categoryId;
  if (scope === 2) return SCOPE2_CATEGORIES.find(c => c.id === categoryId)?.label || categoryId;
  return SCOPE3_CATEGORIES.find(c => c.id === categoryId)?.label || categoryId;
}

export const SCOPE_LABELS: Record<number, string> = {
  1: "Escopo 1 – Emissões Diretas",
  2: "Escopo 2 – Energia Adquirida",
  3: "Escopo 3 – Outras Emissões Indiretas",
};

export const CONSOLIDATION_LABELS: Record<ConsolidationApproach, string> = {
  controle_operacional: "Controle Operacional",
  controle_financeiro: "Controle Financeiro",
  participacao_societaria: "Participação Societária",
};
