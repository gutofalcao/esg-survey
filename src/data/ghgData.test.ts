import { describe, it, expect } from "vitest";
import {
  calculateEmission, getScopeTotal, getTotalEmissions, getBiomassTotal, getVariation,
  DEFAULT_GWP, EmissionSource,
} from "./ghgData";

const src = (over: Partial<EmissionSource>): EmissionSource => ({
  id: "x", scope: 1, categoryId: "combustao_estacionaria", source: "s", description: "", gas: "CO2",
  inputUnit: "L", emissionFactor: 1, emissionFactorUnit: "", gwp: 1, years: {}, isBiomass: false, methodology: "",
  ...over,
});

describe("motor de cálculo GHG Protocol", () => {
  it("emissão = (DA × FE × GWP) / 1000 em tCO₂e", () => {
    expect(calculateEmission(1000, 2.603, 1)).toBeCloseTo(2.603, 9);
    expect(calculateEmission(10, 1000, 1430)).toBe(14300);
  });
  it("GWP AR5 dos 7 gases do Protocolo de Quioto", () => {
    expect(DEFAULT_GWP).toEqual({ CO2: 1, CH4: 28, N2O: 265, HFCs: 1430, PFCs: 7390, SF6: 23500, NF3: 16100 });
  });
  const sources = [
    src({ scope: 1, years: { 2024: { activityData: 0, emission: 100 } } }),
    src({ scope: 2, years: { 2024: { activityData: 0, emission: 50 } } }),
    src({ scope: 3, years: { 2024: { activityData: 0, emission: 25 }, 2025: { activityData: 0, emission: 30 } } }),
    src({ scope: 1, isBiomass: true, years: { 2024: { activityData: 0, emission: 40 } } }),
  ];
  it("CO₂ biogênico fica fora dos totais por escopo e do total", () => {
    expect(getScopeTotal(sources, 1, 2024)).toBe(100);
    expect(getTotalEmissions(sources, 2024)).toBe(175);
    expect(getBiomassTotal(sources, 2024)).toBe(40);
  });
  it("ano sem dado conta como zero", () => {
    expect(getScopeTotal(sources, 2, 2025)).toBe(0);
    expect(getTotalEmissions(sources, 2025)).toBe(30);
  });
  it("variação percentual entre anos", () => {
    expect(getVariation(105, 100)).toBeCloseTo(5, 9);
    expect(getVariation(75, 100)).toBeCloseTo(-25, 9);
    expect(getVariation(10, 0)).toBe(0);
  });
});
