import { describe, expect, it } from "vitest";
import type { EmissionSource } from "@/data/ghgData";
import { recalculateYears } from "./emissionMath";
import {
  inventoryIntensityByScope2Method,
  inventoryTotalByScope2Method,
  normalizeLegacyScope2Sources,
  scope2SourceYear,
  scope2YearEntry,
  scope2YearTotals,
} from "./scope2";

const electricity = (id: string, activityData: number, marketFactor?: number, instrument = "Contrato ABC"): EmissionSource => ({
  id, scope: 2, categoryId: "eletricidade_grid", source: id, description: "", gas: "CO2",
  inputUnit: "MWh", emissionFactor: 0.0817, emissionFactorUnit: "tCO2/MWh", gwp: 1,
  isBiomass: false, methodology: "SIN e contrato",
  years: { 2024: scope2YearEntry(activityData, 0.0817, marketFactor, instrument) },
});
const fixedSource = (scope: 1 | 3, emission: number): EmissionSource => ({
  id: `e${scope}`, scope, categoryId: "", source: `E${scope}`, description: "", gas: "CO2",
  inputUnit: "tCO2e", emissionFactor: 1, emissionFactorUnit: "tCO2e/tCO2e", gwp: 1,
  isBiomass: false, methodology: "", years: { 2024: { activityData: emission, emission } },
});

describe("reporte duplo do Escopo 2", () => {
  it("calcula localização e mercado sobre o mesmo consumo", () => {
    const result = scope2SourceYear(electricity("Matriz", 1000, 0.02), 2024);
    expect(result.locationEmission).toBeCloseTo(81.7, 9);
    expect(result.marketEmission).toBeCloseTo(20, 9);
    expect(result.marketInstrument).toBe("Contrato ABC");
  });

  it("aceita fator de mercado zero como dado informado", () => {
    const totals = scope2YearTotals([electricity("Renovável", 1000, 0)], 2024);
    expect(totals.locationBased).toBeCloseTo(81.7, 9);
    expect(totals).toMatchObject({ marketBased: 0, missingMarketSources: 0 });
  });

  it("não copia localização quando o fator de mercado está ausente", () => {
    const totals = scope2YearTotals([electricity("Sem contrato", 1000)], 2024);
    expect(totals.locationBased).toBeCloseTo(81.7, 9);
    expect(totals.marketBased).toBeNull();
    expect(totals.missingMarketSources).toBe(1);
  });

  it("não apresenta total de mercado com cobertura parcial", () => {
    const totals = scope2YearTotals([
      electricity("Com contrato", 1000, 0.01),
      electricity("Sem contrato", 500),
    ], 2024);
    expect(totals.marketBased).toBeNull();
    expect(totals.missingMarketSources).toBe(1);
    expect(scope2SourceYear(electricity("Com contrato", 1000, 0.01), 2024).marketEmission).toBeCloseTo(10, 9);
  });

  it("soma todas as fontes somente quando a cobertura de mercado é completa", () => {
    const totals = scope2YearTotals([
      electricity("A", 1000, 0.01), electricity("B", 500, 0),
    ], 2024);
    expect(totals.locationBased).toBeCloseTo(122.55, 9);
    expect(totals.marketBased).toBeCloseTo(10, 9);
  });

  it("sinaliza fator de mercado sem evidência contratual", () => {
    expect(scope2YearTotals([electricity("Sem evidência", 1000, 0, "")], 2024).missingMarketEvidence).toBe(1);
  });

  it("não soma localização e mercado no total do inventário", () => {
    const sources = [fixedSource(1, 100), electricity("Matriz", 1000, 0.02), fixedSource(3, 300)];
    expect(inventoryTotalByScope2Method(sources, 2024, "location")).toBeCloseTo(481.7, 9);
    expect(inventoryTotalByScope2Method(sources, 2024, "market")).toBeCloseTo(420, 9);
  });

  it("calcula intensidade pelos dois métodos e não inventa denominador", () => {
    const sources = [fixedSource(1, 100), electricity("Matriz", 1000, 0.02), fixedSource(3, 300)];
    expect(inventoryIntensityByScope2Method(sources, 2024, 100)).toEqual({
      locationBased: 4.817, marketBased: 4.2,
    });
    expect(inventoryIntensityByScope2Method(sources, 2024, 0)).toEqual({ locationBased: null, marketBased: null });
  });

  it("lê fonte antiga de mercado sem transformar seu zero em localização", () => {
    const legacy = electricity("I-REC antigo", 1000);
    legacy.categoryId = "eletricidade_mercado_livre";
    legacy.emissionFactor = 0;
    legacy.years = { 2024: { activityData: 1000, emission: 0 } };
    const [normalized] = normalizeLegacyScope2Sources([legacy], { 2024: 0.0817 });
    const result = scope2SourceYear(normalized, 2024);
    expect(result.locationEmission).toBeCloseTo(81.7, 9);
    expect(result.marketEmission).toBe(0);
    expect(scope2YearTotals([normalized], 2024).missingMarketEvidence).toBe(1);
    expect(legacy.years[2024]).toEqual({ activityData: 1000, emission: 0 });
  });

  it("não inventa localização para fonte antiga sem fator da rede no ano", () => {
    const legacy = electricity("I-REC antigo", 1000);
    legacy.categoryId = "eletricidade_mercado_livre";
    legacy.emissionFactor = 0;
    legacy.years = { 2024: { activityData: 1000, emission: 0 } };
    expect(normalizeLegacyScope2Sources([legacy], {})[0]).toBe(legacy);
  });

  it("edição de consumo recalcula os dois métodos e preserva os fatores do ano", () => {
    const original = electricity("Matriz", 1000, 0.02);
    const years = recalculateYears(original, { emissionFactor: 0.0817, activity: { 2024: 2000 } });
    expect(years[2024].emission).toBeCloseTo(163.4, 9);
    expect(years[2024]).toMatchObject({
      activityData: 2000, emissionFactor: 0.0817,
      marketEmission: 40, marketEmissionFactor: 0.02, marketInstrument: "Contrato ABC",
    });
  });

  it("edição do fator de localização não substitui o fator de mercado", () => {
    const original = electricity("Matriz", 1000, 0.02);
    const years = recalculateYears(original, { emissionFactor: 0.1, activity: { 2024: 1000 } });
    expect(years[2024].emission).toBeCloseTo(100, 9);
    expect(years[2024].marketEmission).toBeCloseTo(20, 9);
    expect(years[2024].marketEmissionFactor).toBe(0.02);
  });
});
