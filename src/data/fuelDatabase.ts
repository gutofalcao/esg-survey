// ========== Banco de Combustíveis e Fatores de Emissão ==========
// Baseado em IPCC 2006, MCTI (Inventário Nacional), DEFRA, FGV/PBGHGP

import { DIESEL_BLEND, GASOLINE_BLEND, blendedCo2, type FuelBlend } from "./fuelBlends";

export interface Fuel {
  id: string;
  name: string;
  category: "fossil_liquid" | "fossil_gas" | "fossil_solid" | "biomass";
  unit: string; // unidade padrão de medida
  density?: number; // kg/L quando aplicável
  ncv?: number; // Poder Calorífico Inferior (TJ/Gg ou GJ/t)
  co2_ef: number; // Fator de emissão CO2 (kgCO2/unidade)
  ch4_ef: number; // Fator de emissão CH4 (kgCH4/unidade)
  n2o_ef: number; // Fator de emissão N2O (kgN2O/unidade)
  co2_biogenic?: number; // CO2 biogênico (kgCO2/unidade)
  source: string;
  /** Mistura obrigatória: os fatores de CO₂ são calculados por ano em src/data/fuelBlends.ts. */
  blend?: FuelBlend;
}

// Unidades: todos os fatores abaixo são kg do gás por unidade do combustível. Os fatores de CH₄ e N₂O
// da IPCC 2006 são publicados em kg/TJ; aqui já estão convertidos pelo poder calorífico implícito no fator de CO₂.

// ========== Combustíveis Fósseis Líquidos ==========
export const FOSSIL_LIQUID_FUELS: Fuel[] = [
  {
    id: "diesel_comercial", name: "Óleo Diesel comercial (com biodiesel)", category: "fossil_liquid", unit: "L",
    density: 0.84, ...blendedCo2(DIESEL_BLEND, 2026), ch4_ef: 0.000139, n2o_ef: 0.000139,
    blend: DIESEL_BLEND, source: "MCTI / IPCC 2006 / mistura obrigatória CNPE"
  },
  {
    id: "diesel", name: "Óleo Diesel (puro, sem biodiesel)", category: "fossil_liquid", unit: "L",
    density: 0.84, co2_ef: 2.6030, ch4_ef: 0.000139, n2o_ef: 0.000139,
    source: "MCTI / IPCC 2006"
  },
  {
    id: "gasolina_c", name: "Gasolina C (com etanol)", category: "fossil_liquid", unit: "L",
    density: 0.742, ...blendedCo2(GASOLINE_BLEND, 2026), ch4_ef: 0.000257, n2o_ef: 0.000080,
    blend: GASOLINE_BLEND, source: "MCTI / IPCC 2006 / mistura obrigatória CNPE"
  },
  {
    id: "gasolina_a", name: "Gasolina A (pura)", category: "fossil_liquid", unit: "L",
    density: 0.742, co2_ef: 2.2120, ch4_ef: 0.000257, n2o_ef: 0.000080,
    source: "MCTI / IPCC 2006"
  },
  {
    id: "gnv", name: "GNV (Gás Natural Veicular)", category: "fossil_gas", unit: "m3",
    co2_ef: 2.0520, ch4_ef: 0.00337, n2o_ef: 0.00011,
    source: "MCTI / IPCC 2006"
  },
  {
    id: "glp", name: "GLP (Gás Liquefeito de Petróleo)", category: "fossil_liquid", unit: "kg",
    co2_ef: 2.9312, ch4_ef: 0.000109, n2o_ef: 0.000022,
    source: "MCTI / IPCC 2006"
  },
  {
    id: "oleo_combustivel", name: "Óleo Combustível", category: "fossil_liquid", unit: "L",
    density: 0.96, co2_ef: 3.0995, ch4_ef: 0.000109, n2o_ef: 0.000022,
    source: "MCTI / IPCC 2006"
  },
  {
    id: "querosene", name: "Querosene / Jet A1", category: "fossil_liquid", unit: "L",
    density: 0.799, co2_ef: 2.5240, ch4_ef: 0.000028, n2o_ef: 0.000028,
    source: "MCTI / IPCC 2006"
  },
  {
    id: "nafta", name: "Nafta", category: "fossil_liquid", unit: "L",
    density: 0.725, co2_ef: 2.1424, ch4_ef: 0.000109, n2o_ef: 0.000022,
    source: "MCTI / IPCC 2006"
  },
];

// ========== Combustíveis Fósseis Gasosos ==========
export const FOSSIL_GAS_FUELS: Fuel[] = [
  {
    id: "gas_natural", name: "Gás Natural", category: "fossil_gas", unit: "m3",
    co2_ef: 2.0520, ch4_ef: 0.000036, n2o_ef: 0.000004,
    source: "MCTI / IPCC 2006"
  },
  {
    id: "gas_coqueria", name: "Gás de Coqueria", category: "fossil_gas", unit: "m3",
    co2_ef: 0.7540, ch4_ef: 0.000036, n2o_ef: 0.000004,
    source: "MCTI / IPCC 2006"
  },
  {
    id: "gas_alto_forno", name: "Gás de Alto Forno", category: "fossil_gas", unit: "m3",
    co2_ef: 1.2980, ch4_ef: 0.000036, n2o_ef: 0.000004,
    source: "MCTI / IPCC 2006"
  },
];

// ========== Combustíveis Sólidos Fósseis ==========
export const FOSSIL_SOLID_FUELS: Fuel[] = [
  {
    id: "carvao_mineral", name: "Carvão Mineral", category: "fossil_solid", unit: "t",
    co2_ef: 2268.0, ch4_ef: 0.240, n2o_ef: 0.0360,
    source: "MCTI / IPCC 2006"
  },
  {
    id: "coque_petroleo", name: "Coque de Petróleo", category: "fossil_solid", unit: "t",
    co2_ef: 3190.0, ch4_ef: 0.0981, n2o_ef: 0.0196,
    source: "MCTI / IPCC 2006"
  },
  {
    id: "coque_carvao", name: "Coque de Carvão Mineral", category: "fossil_solid", unit: "t",
    co2_ef: 2822.0, ch4_ef: 0.264, n2o_ef: 0.0396,
    source: "MCTI / IPCC 2006"
  },
];

// ========== Biomassa (CO2 biogênico) ==========
export const BIOMASS_FUELS: Fuel[] = [
  {
    id: "etanol", name: "Etanol Hidratado", category: "biomass", unit: "L",
    density: 0.809, co2_ef: 0, ch4_ef: 0.000062, n2o_ef: 0.000025,
    co2_biogenic: 1.4570, source: "MCTI / IPCC 2006"
  },
  {
    id: "etanol_anidro", name: "Etanol Anidro", category: "biomass", unit: "L",
    density: 0.791, co2_ef: 0, ch4_ef: 0.000062, n2o_ef: 0.000025,
    co2_biogenic: 1.5260, source: "MCTI / IPCC 2006"
  },
  {
    id: "biodiesel", name: "Biodiesel (B100)", category: "biomass", unit: "L",
    density: 0.88, co2_ef: 0, ch4_ef: 0.000109, n2o_ef: 0.000022,
    co2_biogenic: 2.4310, source: "MCTI / IPCC 2006"
  },
  {
    id: "lenha", name: "Lenha", category: "biomass", unit: "t",
    co2_ef: 0, ch4_ef: 0.431, n2o_ef: 0.0574,
    co2_biogenic: 1608.0, source: "MCTI / IPCC 2006"
  },
  {
    id: "bagaco_cana", name: "Bagaço de Cana", category: "biomass", unit: "t",
    co2_ef: 0, ch4_ef: 0.344, n2o_ef: 0.0459,
    co2_biogenic: 1147.0, source: "MCTI / IPCC 2006"
  },
  {
    id: "carvao_vegetal", name: "Carvão Vegetal", category: "biomass", unit: "t",
    co2_ef: 0, ch4_ef: 5.12, n2o_ef: 0.1024,
    co2_biogenic: 2867.0, source: "MCTI / IPCC 2006"
  },
  {
    id: "licor_negro", name: "Licor Negro", category: "biomass", unit: "t",
    co2_ef: 0, ch4_ef: 0.0374, n2o_ef: 0.0249,
    co2_biogenic: 1188.0, source: "MCTI / IPCC 2006"
  },
];

// ========== Todos os combustíveis ==========
export const ALL_FUELS: Fuel[] = [
  ...FOSSIL_LIQUID_FUELS,
  ...FOSSIL_GAS_FUELS,
  ...FOSSIL_SOLID_FUELS,
  ...BIOMASS_FUELS,
];

// ========== Fatores de emissão do SIN (Sistema Interligado Nacional) ==========
// Média anual do fator médio mensal publicado pelo MCTI, em tCO₂/MWh. Só entram anos já fechados pelo MCTI:
// o ano corrente fica sem fator até a publicação (ou até o cadastro no painel de administração).
// A partir de janeiro de 2025 o MCTI ampliou a base de cálculo, o que afeta a comparação com anos anteriores.
export const SIN_EMISSION_FACTORS: Record<number, number> = {
  2020: 0.0617,
  2021: 0.1264,
  2022: 0.0426,
  2023: 0.0385,
  2024: 0.0545,
  2025: 0.0461,
};

// ========== Gases refrigerantes (Escopo 1 - Fugitivas) ==========
export interface Refrigerant {
  id: string;
  name: string;
  gwp: number; // AR5
  source: string;
}

export const REFRIGERANTS: Refrigerant[] = [
  { id: "hfc_134a", name: "HFC-134a (R-134a)", gwp: 1300, source: "AR5 IPCC" },
  { id: "hfc_32", name: "HFC-32 (R-32)", gwp: 677, source: "AR5 IPCC" },
  { id: "hfc_125", name: "HFC-125 (R-125)", gwp: 3170, source: "AR5 IPCC" },
  { id: "hfc_143a", name: "HFC-143a (R-143a)", gwp: 4800, source: "AR5 IPCC" },
  { id: "hfc_152a", name: "HFC-152a (R-152a)", gwp: 138, source: "AR5 IPCC" },
  { id: "hfc_227ea", name: "HFC-227ea", gwp: 3350, source: "AR5 IPCC" },
  { id: "r_404a", name: "R-404A (mistura)", gwp: 3943, source: "AR5 IPCC" },
  { id: "r_407c", name: "R-407C (mistura)", gwp: 1624, source: "AR5 IPCC" },
  { id: "r_410a", name: "R-410A (mistura)", gwp: 1924, source: "AR5 IPCC" },
  { id: "r_507a", name: "R-507A (mistura)", gwp: 3985, source: "AR5 IPCC" },
  { id: "sf6", name: "SF₆ (Hexafluoreto de Enxofre)", gwp: 23500, source: "AR5 IPCC" },
  { id: "co2_extintores", name: "CO₂ (Extintores)", gwp: 1, source: "AR5 IPCC" },
];

// ========== Tipos de veículos para combustão móvel ==========
export interface VehicleType {
  id: string;
  name: string;
  defaultFuelId: string;
}

export const VEHICLE_TYPES: VehicleType[] = [
  { id: "carro_leve_gasolina", name: "Automóvel Leve – Gasolina C", defaultFuelId: "gasolina_c" },
  { id: "carro_leve_etanol", name: "Automóvel Leve – Etanol", defaultFuelId: "etanol" },
  { id: "carro_leve_flex", name: "Automóvel Leve – Flex (Gasolina C)", defaultFuelId: "gasolina_c" },
  { id: "carro_leve_gnv", name: "Automóvel Leve – GNV", defaultFuelId: "gnv" },
  { id: "carro_leve_diesel", name: "Automóvel Leve – Diesel", defaultFuelId: "diesel_comercial" },
  { id: "caminhao_leve", name: "Caminhão Leve", defaultFuelId: "diesel_comercial" },
  { id: "caminhao_medio", name: "Caminhão Médio", defaultFuelId: "diesel_comercial" },
  { id: "caminhao_pesado", name: "Caminhão Pesado", defaultFuelId: "diesel_comercial" },
  { id: "onibus", name: "Ônibus", defaultFuelId: "diesel_comercial" },
  { id: "motocicleta", name: "Motocicleta", defaultFuelId: "gasolina_c" },
  { id: "empilhadeira_glp", name: "Empilhadeira – GLP", defaultFuelId: "glp" },
  { id: "empilhadeira_diesel", name: "Empilhadeira – Diesel", defaultFuelId: "diesel_comercial" },
  { id: "trator", name: "Trator / Máquina Agrícola", defaultFuelId: "diesel_comercial" },
  { id: "embarcacao", name: "Embarcação", defaultFuelId: "diesel_comercial" },
];

// ========== Tipos de transporte para Escopo 3 ==========
export interface TransportMode {
  id: string;
  name: string;
  unit: string; // tkm ou passageiro-km
  ef: number; // kgCO2e por unidade
  source: string;
}

export const TRANSPORT_MODES: TransportMode[] = [
  { id: "rodo_carga", name: "Rodoviário – Carga", unit: "tkm", ef: 0.062, source: "GHG Protocol Tool" },
  { id: "ferro_carga", name: "Ferroviário – Carga", unit: "tkm", ef: 0.023, source: "GHG Protocol Tool" },
  { id: "hidro_carga", name: "Hidroviário – Carga", unit: "tkm", ef: 0.016, source: "GHG Protocol Tool" },
  { id: "aereo_carga", name: "Aéreo – Carga", unit: "tkm", ef: 0.602, source: "GHG Protocol Tool" },
  { id: "aereo_domestico", name: "Aéreo – Passageiros (doméstico)", unit: "passageiro_km", ef: 0.255, source: "DEFRA 2024" },
  { id: "aereo_internacional", name: "Aéreo – Passageiros (internacional)", unit: "passageiro_km", ef: 0.195, source: "DEFRA 2024" },
  { id: "onibus_urbano", name: "Ônibus Urbano", unit: "passageiro_km", ef: 0.089, source: "DEFRA 2024" },
  { id: "onibus_interurbano", name: "Ônibus Interurbano", unit: "passageiro_km", ef: 0.027, source: "DEFRA 2024" },
  { id: "taxi_app", name: "Táxi / App (carro)", unit: "passageiro_km", ef: 0.149, source: "DEFRA 2024" },
  { id: "metro_trem", name: "Metrô / Trem Urbano", unit: "passageiro_km", ef: 0.035, source: "DEFRA 2024" },
];

// ========== Tipos de resíduos para Escopo 3 Cat.5 ==========
export interface WasteType {
  id: string;
  name: string;
  treatment: string;
  ef: number; // tCO2e/tonelada de resíduo
  source: string;
}

export const WASTE_TYPES: WasteType[] = [
  { id: "aterro_geral", name: "Resíduo Geral", treatment: "Aterro Sanitário", ef: 1.30, source: "IPCC 2006 Vol.5" },
  { id: "aterro_organico", name: "Resíduo Orgânico", treatment: "Aterro Sanitário", ef: 1.90, source: "IPCC 2006 Vol.5" },
  { id: "compostagem", name: "Resíduo Orgânico", treatment: "Compostagem", ef: 0.17, source: "IPCC 2006 Vol.5" },
  { id: "reciclagem", name: "Resíduo Reciclável", treatment: "Reciclagem", ef: 0.02, source: "IPCC 2006 Vol.5" },
  { id: "incineracao", name: "Resíduo Geral", treatment: "Incineração", ef: 0.99, source: "IPCC 2006 Vol.5" },
  { id: "efluente_aerobio", name: "Efluente Líquido", treatment: "Tratamento Aeróbio", ef: 0.19, source: "IPCC 2006 Vol.5" },
  { id: "efluente_anaerobio", name: "Efluente Líquido", treatment: "Tratamento Anaeróbio", ef: 0.69, source: "IPCC 2006 Vol.5" },
];
