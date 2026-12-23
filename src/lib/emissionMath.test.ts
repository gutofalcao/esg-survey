import { describe, it, expect } from "vitest";
import { combustionSources, emissionTonnes, factorMass, periodEmissionKg, recalculateYears, refrigerantGas, yearEmission } from "./emissionMath";
import { ALL_FUELS, TRANSPORT_MODES, WASTE_TYPES } from "@/data/fuelDatabase";
import { DEFAULT_GWP, getBiomassTotal, getScopeTotal, type EmissionSource } from "@/data/ghgData";
import { parseImportRows } from "./importSources";

const src = (over: Partial<EmissionSource>): EmissionSource => ({
  id: "x", scope: 1, categoryId: "combustao_estacionaria", source: "s", description: "", gas: "CO2",
  inputUnit: "L", emissionFactor: 1, emissionFactorUnit: "kgCO2/L", gwp: 1, years: {}, isBiomass: false, methodology: "",
  ...over,
});
const fuel = (id: string) => ALL_FUELS.find(f => f.id === id)!;
const gwp = { CH4: DEFAULT_GWP.CH4, N2O: DEFAULT_GWP.N2O };
let n = 0;
const newId = () => `id-${++n}`;

describe("unidade do fator de emissão", () => {
  it("reconhece fator em tonelada e em quilograma", () => {
    expect(factorMass("tCO2/MWh")).toBe("t");
    expect(factorMass("tCO2e/t resíduo")).toBe("t");
    expect(factorMass("tN2O/kg")).toBe("t");
    expect(factorMass("kgCO2/L")).toBe("kg");
    expect(factorMass("")).toBe("kg");
  });
  it("fator em kg é dividido por 1000", () => {
    expect(emissionTonnes(1000, src({ emissionFactor: 2.603 }))).toBeCloseTo(2.603, 9);
  });
  it("fator em t não é dividido por 1000 (eletricidade)", () => {
    expect(emissionTonnes(6365, src({ inputUnit: "MWh", emissionFactor: 0.0817, emissionFactorUnit: "tCO2/MWh" }))).toBeCloseTo(520.0205, 6);
  });
  it("dado lançado direto em tCO₂e é repetido, sem fator nem divisão", () => {
    expect(emissionTonnes(2613.441, src({ inputUnit: "tCO2e", emissionFactor: 1, emissionFactorUnit: "tCO2e/tCO2e" }))).toBe(2613.441);
  });
  it("aplica o GWP ao gás (HFC-134a: 31,5 kg × 1430)", () => {
    expect(emissionTonnes(31.5, src({ inputUnit: "kg", emissionFactorUnit: "kg/kg", gwp: 1430 }))).toBeCloseTo(45.045, 9);
  });
});

describe("edição na tabela do inventário", () => {
  const direct = src({ inputUnit: "tCO2e", emissionFactorUnit: "tCO2e/tCO2e", years: { 2024: { activityData: 100, emission: 100 }, 2025: { activityData: 110, emission: 110 } } });
  it("não reduz em 1000 vezes uma fonte lançada em tCO₂e", () => {
    const years = recalculateYears(direct, { emissionFactor: 1, activity: { 2024: 100, 2025: 120 } });
    expect(years[2025]).toEqual({ activityData: 120, emission: 120 });
  });
  it("não altera a emissão registrada de um ano que não foi editado", () => {
    const stored = src({ years: { 2024: { activityData: 107692, emission: 280 }, 2025: { activityData: 100000, emission: 260 } } , emissionFactor: 2.6 });
    const years = recalculateYears(stored, { emissionFactor: 2.6, activity: { 2024: 107692, 2025: 90000 } });
    expect(years[2024].emission).toBe(280);
    expect(years[2025].emission).toBeCloseTo(234, 9);
  });
  it("mantém o fator do SIN de cada ano ao editar o consumo", () => {
    const grid = src({ scope: 2, inputUnit: "MWh", emissionFactor: 0.0817, emissionFactorUnit: "tCO2/MWh", years: {
      2022: { activityData: 1000, emission: 42.6, emissionFactor: 0.0426 }, 2024: { activityData: 1000, emission: 81.7, emissionFactor: 0.0817 },
    } });
    const years = recalculateYears(grid, { emissionFactor: 0.0817, activity: { 2022: 2000, 2024: 1000 } });
    expect(years[2022]).toEqual({ activityData: 2000, emission: 85.2, emissionFactor: 0.0426 });
    expect(years[2024].emission).toBe(81.7);
  });
  it("fator alterado na tabela recalcula todos os anos com o novo fator", () => {
    const stored = src({ emissionFactor: 2.6, years: { 2024: { activityData: 1000, emission: 2.6 }, 2025: { activityData: 2000, emission: 5.2 } } });
    const years = recalculateYears(stored, { emissionFactor: 3, activity: { 2024: 1000, 2025: 2000 } });
    expect(years[2024].emission).toBeCloseTo(3, 9);
    expect(years[2025].emission).toBeCloseTo(6, 9);
  });
});

describe("lançamento periódico", () => {
  it("grava kgCO₂e coerentes com o fator em t (100 MWh × 0,0817 tCO₂/MWh = 8.170 kg)", () => {
    const grid = src({ scope: 2, inputUnit: "MWh", emissionFactor: 0.0817, emissionFactorUnit: "tCO2/MWh" });
    expect(periodEmissionKg(grid, 2024, 100)).toBeCloseTo(8170, 6);
  });
  it("grava kgCO₂e coerentes com o fator em kg e com o dado em tCO₂e", () => {
    expect(periodEmissionKg(src({ emissionFactor: 2.6 }), 2024, 1000)).toBeCloseTo(2600, 6);
    expect(periodEmissionKg(src({ inputUnit: "tCO2e" }), 2024, 3)).toBe(3000);
  });
  it("usa o fator próprio do ano quando existe", () => {
    const grid = src({ inputUnit: "MWh", emissionFactor: 0.0817, emissionFactorUnit: "tCO2/MWh", years: { 2022: { activityData: 0, emission: 0, emissionFactor: 0.0426 } } });
    expect(yearEmission(grid, 2022, 1000)).toBeCloseTo(42.6, 9);
  });
});

describe("combustão (GHG Protocol)", () => {
  const input = { categoryId: "combustao_movel" as const, name: "Frota", description: "", methodology: "MCTI", gwp, newId };
  it("diesel: uma fonte com CO₂ + CH₄ + N₂O em CO₂e", () => {
    const [only, ...rest] = combustionSources(fuel("diesel"), { ...input, activity: { 2024: 1000 } });
    expect(rest).toHaveLength(0);
    expect(only.isBiomass).toBe(false);
    expect(only.emissionFactor).toBeCloseTo(2.603 + 0.000139 * 28 + 0.000139 * 265, 9);
    expect(only.years[2024].emission).toBeCloseTo(2.643727, 6);
  });
  it("etanol: CH₄ e N₂O entram no Escopo 1 e só o CO₂ biogênico fica fora dos totais", () => {
    const created = combustionSources(fuel("etanol"), { ...input, activity: { 2024: 10000 } });
    expect(created).toHaveLength(2);
    expect(getScopeTotal(created, 1, 2024)).toBeCloseTo(10000 * (0.000062 * 28 + 0.000025 * 265) / 1000, 9);
    expect(getBiomassTotal(created, 2024)).toBeCloseTo(14.57, 9);
  });
  it("gasolina C: parte fóssil no Escopo 1 e fração de etanol como CO₂ biogênico", () => {
    const created = combustionSources(fuel("gasolina_c"), { ...input, activity: { 2024: 1000 } });
    expect(getScopeTotal(created, 1, 2024)).toBeCloseTo((2.212 * 0.73 + 0.000257 * 28 + 0.00008 * 265), 9);
    expect(getBiomassTotal(created, 2024)).toBeCloseTo(1.526 * 0.27, 9);
  });
  it("diesel B e gasolina C usam a mistura de cada ano", () => {
    const created = combustionSources(fuel("gasolina_c"), { ...input, activity: { 2024: 1000, 2026: 1000 } });
    const fossil = created.find(s => !s.isBiomass)!;
    expect(fossil.years[2026].emission).toBeLessThan(fossil.years[2024].emission);
    expect(fossil.years[2024].emissionFactor).toBeCloseTo(2.212 * 0.73 + 0.000257 * 28 + 0.00008 * 265, 9);
    expect(getBiomassTotal(created, 2026)).toBeCloseTo(1.526 * 0.3083, 9);
  });
  it("recalcular a fonte gerada preserva CH₄ e N₂O", () => {
    const [only] = combustionSources(fuel("diesel"), { ...input, activity: { 2024: 1000 } });
    const years = recalculateYears(only, { emissionFactor: only.emissionFactor, activity: { 2024: 2000 } });
    expect(years[2024].emission).toBeCloseTo(2 * 2.643727, 6);
  });
  it("usa o GWP vigente informado, não um valor fixo", () => {
    const [only] = combustionSources(fuel("diesel"), { ...input, gwp: { CH4: 30, N2O: 300 }, activity: { 2024: 1000 } });
    expect(only.emissionFactor).toBeCloseTo(2.603 + 0.000139 * 30 + 0.000139 * 300, 9);
  });
});

describe("fatores auxiliares", () => {
  it("transporte está em kgCO₂e por unidade (1.000 passageiro-km aéreo doméstico = 0,255 tCO₂e)", () => {
    const air = TRANSPORT_MODES.find(t => t.id === "aereo_domestico")!;
    expect(emissionTonnes(1000, src({ inputUnit: air.unit, emissionFactor: air.ef, emissionFactorUnit: `kgCO2e/${air.unit}` }))).toBeCloseTo(0.255, 9);
    expect(TRANSPORT_MODES.every(t => t.ef >= 0.01)).toBe(true);
  });
  it("resíduos estão em tCO₂e por tonelada (10 t em aterro = 13 tCO₂e)", () => {
    const landfill = WASTE_TYPES.find(w => w.id === "aterro_geral")!;
    expect(emissionTonnes(10, src({ inputUnit: "t", emissionFactor: landfill.ef, emissionFactorUnit: "tCO2e/t" }))).toBeCloseTo(13, 9);
  });
  it("identifica o gás do refrigerante", () => {
    expect(refrigerantGas("SF₆ (Hexafluoreto de Enxofre)")).toBe("SF6");
    expect(refrigerantGas("CO₂ (Extintores)")).toBe("CO2");
    expect(refrigerantGas("HFC-134a (R-134a)")).toBe("HFCs");
  });
});

describe("importação respeita a unidade do fator", () => {
  const row = { Escopo: 2, Categoria: "Eletricidade (Grid/SIN)", Fonte: "Matriz", Gás: "CO2", GWP: "", Ano: 2024 };
  it("fator em tCO₂/MWh não é dividido por 1000", () => {
    const r = parseImportRows([{ ...row, "Unidade do dado": "MWh", "Fator de emissão": "0,0817", "Unidade do fator": "tCO2/MWh", "Dado de atividade": 1000 }], [2024], newId);
    expect(r.errors).toEqual([]);
    expect(r.sources[0].years[2024].emission).toBeCloseTo(81.7, 9);
  });
  it("dado em tCO₂e é importado sem conversão", () => {
    const r = parseImportRows([{ ...row, Escopo: 3, Categoria: "6", "Unidade do dado": "tCO2e", "Fator de emissão": 1, "Unidade do fator": "tCO2e/tCO2e", "Dado de atividade": "26,12" }], [2024], newId);
    expect(r.sources[0].years[2024].emission).toBeCloseTo(26.12, 9);
  });
});
