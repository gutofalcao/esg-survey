export interface EmissionSource {
  id: string;
  category: string;
  source: string;
  scope: 1 | 2 | 3;
  unit: string;
  years: Record<number, number>;
}

export interface ReductionAction {
  id: string;
  title: string;
  description: string;
  scope: 1 | 2 | 3;
  estimatedReduction: number; // tCO2e
  status: "planejada" | "em andamento" | "concluída";
  deadline: string;
  responsible: string;
}

export interface ReductionTarget {
  id: string;
  scope: 1 | 2 | 3;
  baseYear: number;
  targetYear: number;
  reductionPercent: number;
}

const currentYear = new Date().getFullYear();
export const YEARS = [currentYear - 2, currentYear - 1, currentYear];

export const defaultEmissionSources: EmissionSource[] = [
  // Escopo 1 - Emissões Diretas
  { id: "1", category: "Combustão Estacionária", source: "Geradores a Diesel", scope: 1, unit: "tCO2e", years: { [YEARS[0]]: 120, [YEARS[1]]: 115, [YEARS[2]]: 105 } },
  { id: "2", category: "Combustão Estacionária", source: "Caldeiras a Gás Natural", scope: 1, unit: "tCO2e", years: { [YEARS[0]]: 340, [YEARS[1]]: 325, [YEARS[2]]: 310 } },
  { id: "3", category: "Combustão Móvel", source: "Frota Própria (Diesel)", scope: 1, unit: "tCO2e", years: { [YEARS[0]]: 280, [YEARS[1]]: 260, [YEARS[2]]: 230 } },
  { id: "4", category: "Emissões Fugitivas", source: "Ar Condicionado (HFC)", scope: 1, unit: "tCO2e", years: { [YEARS[0]]: 45, [YEARS[1]]: 42, [YEARS[2]]: 38 } },
  { id: "5", category: "Processos Industriais", source: "Processo Produtivo", scope: 1, unit: "tCO2e", years: { [YEARS[0]]: 190, [YEARS[1]]: 185, [YEARS[2]]: 175 } },

  // Escopo 2 - Energia Elétrica
  { id: "6", category: "Energia Elétrica", source: "Consumo de Eletricidade (Grid)", scope: 2, unit: "tCO2e", years: { [YEARS[0]]: 520, [YEARS[1]]: 480, [YEARS[2]]: 420 } },

  // Escopo 3 - Emissões Indiretas
  { id: "7", category: "Transporte e Distribuição", source: "Transporte de Produtos (Upstream)", scope: 3, unit: "tCO2e", years: { [YEARS[0]]: 310, [YEARS[1]]: 295, [YEARS[2]]: 280 } },
  { id: "8", category: "Viagens de Negócios", source: "Viagens Aéreas", scope: 3, unit: "tCO2e", years: { [YEARS[0]]: 85, [YEARS[1]]: 90, [YEARS[2]]: 75 } },
  { id: "9", category: "Deslocamento de Funcionários", source: "Commuting", scope: 3, unit: "tCO2e", years: { [YEARS[0]]: 130, [YEARS[1]]: 125, [YEARS[2]]: 118 } },
  { id: "10", category: "Resíduos", source: "Disposição de Resíduos Sólidos", scope: 3, unit: "tCO2e", years: { [YEARS[0]]: 65, [YEARS[1]]: 58, [YEARS[2]]: 50 } },
  { id: "11", category: "Compra de Bens e Serviços", source: "Matérias-primas", scope: 3, unit: "tCO2e", years: { [YEARS[0]]: 420, [YEARS[1]]: 400, [YEARS[2]]: 385 } },
];

export const defaultReductionActions: ReductionAction[] = [
  { id: "a1", title: "Substituição de frota por veículos elétricos", description: "Substituir 30% da frota diesel por veículos elétricos até o final do período.", scope: 1, estimatedReduction: 70, status: "em andamento", deadline: `${currentYear + 1}-12-31`, responsible: "Departamento de Logística" },
  { id: "a2", title: "Migração para energia renovável", description: "Contratar 100% de energia de fontes renováveis via mercado livre.", scope: 2, estimatedReduction: 200, status: "planejada", deadline: `${currentYear + 1}-06-30`, responsible: "Departamento de Facilities" },
  { id: "a3", title: "Programa de eficiência energética", description: "Instalação de LED, automação e sensores de presença em todas as unidades.", scope: 2, estimatedReduction: 80, status: "em andamento", deadline: `${currentYear}-12-31`, responsible: "Engenharia" },
  { id: "a4", title: "Otimização de rotas logísticas", description: "Implementar software de roteirização para reduzir km rodados.", scope: 3, estimatedReduction: 45, status: "concluída", deadline: `${currentYear}-06-30`, responsible: "Supply Chain" },
  { id: "a5", title: "Programa de trabalho remoto", description: "Expandir home office para reduzir deslocamento de funcionários.", scope: 3, estimatedReduction: 35, status: "em andamento", deadline: `${currentYear}-12-31`, responsible: "Recursos Humanos" },
  { id: "a6", title: "Substituição de gás refrigerante", description: "Trocar HFC por refrigerantes de baixo GWP nos sistemas de climatização.", scope: 1, estimatedReduction: 25, status: "planejada", deadline: `${currentYear + 2}-06-30`, responsible: "Manutenção" },
];

export const defaultTargets: ReductionTarget[] = [
  { id: "t1", scope: 1, baseYear: YEARS[0], targetYear: currentYear + 5, reductionPercent: 30 },
  { id: "t2", scope: 2, baseYear: YEARS[0], targetYear: currentYear + 5, reductionPercent: 50 },
  { id: "t3", scope: 3, baseYear: YEARS[0], targetYear: currentYear + 5, reductionPercent: 20 },
];

export function getScopeTotal(sources: EmissionSource[], scope: 1 | 2 | 3, year: number): number {
  return sources.filter(s => s.scope === scope).reduce((sum, s) => sum + (s.years[year] || 0), 0);
}

export function getTotalEmissions(sources: EmissionSource[], year: number): number {
  return sources.reduce((sum, s) => sum + (s.years[year] || 0), 0);
}

export function getVariation(current: number, previous: number): number {
  if (previous === 0) return 0;
  return ((current - previous) / previous) * 100;
}

export const SCOPE_LABELS: Record<number, string> = {
  1: "Escopo 1 – Emissões Diretas",
  2: "Escopo 2 – Energia Elétrica",
  3: "Escopo 3 – Outras Indiretas",
};
