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

// GWP padrões (AR5)
export const DEFAULT_GWP: Record<GHGGas, number> = {
  CO2: 1,
  CH4: 28,
  N2O: 265,
  HFCs: 1430,
  PFCs: 7390,
  SF6: 23500,
  NF3: 16100,
};

// Fontes de emissão de exemplo
export const defaultEmissionSources: EmissionSource[] = [
  // Escopo 1
  {
    id: "1", scope: 1, categoryId: "combustao_estacionaria", source: "Geradores a Diesel",
    description: "Consumo de diesel em geradores de emergência", gas: "CO2", inputUnit: "L",
    emissionFactor: 2.6, emissionFactorUnit: "kgCO2/L", gwp: 1, isBiomass: false,
    methodology: "IPCC 2006 Vol.2",
    years: { [YEARS[0]]: { activityData: 46154, emission: 120 }, [YEARS[1]]: { activityData: 44231, emission: 115 }, [YEARS[2]]: { activityData: 40385, emission: 105 } },
  },
  {
    id: "2", scope: 1, categoryId: "combustao_estacionaria", source: "Caldeiras a Gás Natural",
    description: "Queima de gás natural em caldeiras de processo", gas: "CO2", inputUnit: "m3",
    emissionFactor: 2.15, emissionFactorUnit: "kgCO2/m3", gwp: 1, isBiomass: false,
    methodology: "IPCC 2006 Vol.2",
    years: { [YEARS[0]]: { activityData: 158140, emission: 340 }, [YEARS[1]]: { activityData: 151163, emission: 325 }, [YEARS[2]]: { activityData: 144186, emission: 310 } },
  },
  {
    id: "3", scope: 1, categoryId: "combustao_movel", source: "Frota Própria (Diesel)",
    description: "Consumo de diesel pela frota de veículos próprios", gas: "CO2", inputUnit: "L",
    emissionFactor: 2.6, emissionFactorUnit: "kgCO2/L", gwp: 1, isBiomass: false,
    methodology: "IPCC 2006 Vol.2",
    years: { [YEARS[0]]: { activityData: 107692, emission: 280 }, [YEARS[1]]: { activityData: 100000, emission: 260 }, [YEARS[2]]: { activityData: 88462, emission: 230 } },
  },
  {
    id: "4", scope: 1, categoryId: "emissoes_fugitivas", source: "Ar Condicionado (HFC-134a)",
    description: "Recarga de gás refrigerante HFC-134a", gas: "HFCs", inputUnit: "kg",
    emissionFactor: 1, emissionFactorUnit: "kgHFC/kg", gwp: 1430, isBiomass: false,
    methodology: "IPCC 2006 Vol.3",
    years: { [YEARS[0]]: { activityData: 31.5, emission: 45 }, [YEARS[1]]: { activityData: 29.4, emission: 42 }, [YEARS[2]]: { activityData: 26.6, emission: 38 } },
  },
  {
    id: "5", scope: 1, categoryId: "processos_industriais", source: "Processo Produtivo",
    description: "Emissões de processo industrial", gas: "CO2", inputUnit: "tCO2e",
    emissionFactor: 1, emissionFactorUnit: "tCO2e/tCO2e", gwp: 1, isBiomass: false,
    methodology: "IPCC 2006 Vol.3",
    years: { [YEARS[0]]: { activityData: 190, emission: 190 }, [YEARS[1]]: { activityData: 185, emission: 185 }, [YEARS[2]]: { activityData: 175, emission: 175 } },
  },
  // Escopo 2
  {
    id: "6", scope: 2, categoryId: "eletricidade_grid", source: "Consumo de Eletricidade (SIN)",
    description: "Energia elétrica adquirida do Sistema Interligado Nacional", gas: "CO2", inputUnit: "MWh",
    emissionFactor: 0.0817, emissionFactorUnit: "tCO2/MWh", gwp: 1, isBiomass: false,
    methodology: "MCTI Fator Médio SIN",
    years: { [YEARS[0]]: { activityData: 6365, emission: 520 }, [YEARS[1]]: { activityData: 5875, emission: 480 }, [YEARS[2]]: { activityData: 5141, emission: 420 } },
  },
  // Escopo 3
  {
    id: "7", scope: 3, categoryId: "3.1", source: "Matérias-primas",
    description: "Emissões do ciclo de vida das matérias-primas compradas", gas: "CO2", inputUnit: "tCO2e",
    emissionFactor: 1, emissionFactorUnit: "tCO2e/tCO2e", gwp: 1, isBiomass: false,
    methodology: "Ecoinvent / Fatores setoriais",
    years: { [YEARS[0]]: { activityData: 420, emission: 420 }, [YEARS[1]]: { activityData: 400, emission: 400 }, [YEARS[2]]: { activityData: 385, emission: 385 } },
  },
  {
    id: "8", scope: 3, categoryId: "3.4", source: "Transporte de Produtos (upstream)",
    description: "Frete terceirizado de insumos", gas: "CO2", inputUnit: "tkm",
    emissionFactor: 0.062, emissionFactorUnit: "kgCO2/tkm", gwp: 1, isBiomass: false,
    methodology: "GHG Protocol Tool - Transport",
    years: { [YEARS[0]]: { activityData: 5000000, emission: 310 }, [YEARS[1]]: { activityData: 4758065, emission: 295 }, [YEARS[2]]: { activityData: 4516129, emission: 280 } },
  },
  {
    id: "9", scope: 3, categoryId: "3.5", source: "Resíduos Sólidos",
    description: "Disposição de resíduos em aterro sanitário", gas: "CH4", inputUnit: "t",
    emissionFactor: 1.3, emissionFactorUnit: "tCO2e/t resíduo", gwp: 1, isBiomass: false,
    methodology: "IPCC 2006 Vol.5",
    years: { [YEARS[0]]: { activityData: 50, emission: 65 }, [YEARS[1]]: { activityData: 44.6, emission: 58 }, [YEARS[2]]: { activityData: 38.5, emission: 50 } },
  },
  {
    id: "10", scope: 3, categoryId: "3.6", source: "Viagens Aéreas",
    description: "Deslocamentos aéreos de funcionários a negócios", gas: "CO2", inputUnit: "passageiro_km",
    emissionFactor: 0.000255, emissionFactorUnit: "tCO2e/passageiro-km", gwp: 1, isBiomass: false,
    methodology: "DEFRA Emission Factors",
    years: { [YEARS[0]]: { activityData: 333333, emission: 85 }, [YEARS[1]]: { activityData: 352941, emission: 90 }, [YEARS[2]]: { activityData: 294118, emission: 75 } },
  },
  {
    id: "11", scope: 3, categoryId: "3.7", source: "Deslocamento Casa-Trabalho",
    description: "Commuting diário dos funcionários", gas: "CO2", inputUnit: "km",
    emissionFactor: 0.00019, emissionFactorUnit: "tCO2e/km", gwp: 1, isBiomass: false,
    methodology: "GHG Protocol Tool - Commuting",
    years: { [YEARS[0]]: { activityData: 684211, emission: 130 }, [YEARS[1]]: { activityData: 657895, emission: 125 }, [YEARS[2]]: { activityData: 621053, emission: 118 } },
  },
];

export const defaultReductionActions: ReductionAction[] = [
  { id: "a1", title: "Substituição de frota por veículos elétricos", description: "Substituir 30% da frota diesel por veículos elétricos até o final do período.", scope: 1, categoryId: "combustao_movel", estimatedReduction: 70, status: "em andamento", deadline: `${currentYear + 1}-12-31`, responsible: "Departamento de Logística", investmentBRL: 850000 },
  { id: "a2", title: "Migração para energia renovável", description: "Contratar 100% de energia de fontes renováveis via mercado livre.", scope: 2, categoryId: "eletricidade_mercado_livre", estimatedReduction: 200, status: "planejada", deadline: `${currentYear + 1}-06-30`, responsible: "Departamento de Facilities", investmentBRL: 120000 },
  { id: "a3", title: "Programa de eficiência energética", description: "Instalação de LED, automação e sensores de presença em todas as unidades.", scope: 2, categoryId: "eletricidade_grid", estimatedReduction: 80, status: "em andamento", deadline: `${currentYear}-12-31`, responsible: "Engenharia", investmentBRL: 320000 },
  { id: "a4", title: "Otimização de rotas logísticas", description: "Implementar software de roteirização para reduzir km rodados.", scope: 3, categoryId: "3.4", estimatedReduction: 45, status: "concluída", deadline: `${currentYear}-06-30`, responsible: "Supply Chain", investmentBRL: 75000 },
  { id: "a5", title: "Programa de trabalho remoto", description: "Expandir home office para reduzir deslocamento de funcionários.", scope: 3, categoryId: "3.7", estimatedReduction: 35, status: "em andamento", deadline: `${currentYear}-12-31`, responsible: "Recursos Humanos", investmentBRL: 45000 },
  { id: "a6", title: "Substituição de gás refrigerante", description: "Trocar HFC por refrigerantes de baixo GWP nos sistemas de climatização.", scope: 1, categoryId: "emissoes_fugitivas", estimatedReduction: 25, status: "planejada", deadline: `${currentYear + 2}-06-30`, responsible: "Manutenção", investmentBRL: 180000 },
];

export const defaultTargets: ReductionTarget[] = [
  { id: "t1", scope: 1, baseYear: YEARS[0], targetYear: currentYear + 5, reductionPercent: 30, type: "absoluta" },
  { id: "t2", scope: 2, baseYear: YEARS[0], targetYear: currentYear + 5, reductionPercent: 50, type: "absoluta" },
  { id: "t3", scope: 3, baseYear: YEARS[0], targetYear: currentYear + 5, reductionPercent: 20, type: "absoluta" },
];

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

export function calculateEmission(activityData: number, emissionFactor: number, gwp: number): number {
  return (activityData * emissionFactor * gwp) / 1000; // resultado em tCO2e
}

export function getCategoryLabel(scope: 1 | 2 | 3, categoryId: string): string {
  if (scope === 1) return SCOPE1_CATEGORIES.find(c => c.id === categoryId)?.label || categoryId;
  if (scope === 2) return SCOPE2_CATEGORIES.find(c => c.id === categoryId)?.label || categoryId;
  return SCOPE3_CATEGORIES.find(c => c.id === categoryId)?.label || categoryId;
}

export const SCOPE_LABELS: Record<number, string> = {
  1: "Escopo 1 – Emissões Diretas",
  2: "Escopo 2 – Energia Elétrica",
  3: "Escopo 3 – Outras Emissões Indiretas",
};

export const CONSOLIDATION_LABELS: Record<ConsolidationApproach, string> = {
  controle_operacional: "Controle Operacional",
  controle_financeiro: "Controle Financeiro",
  participacao_societaria: "Participação Societária",
};
