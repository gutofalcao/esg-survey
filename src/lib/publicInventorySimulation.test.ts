import { describe, expect, it } from "vitest";
import { getTotalEmissions } from "@/data/ghgData";
import { defaultSimulationRates, publicChartSources, publicInventories, publicInventoryScenarios } from "./publicInventorySimulation";

describe("inventários públicos isolados", () => {
  const [suzano, vale, movida] = publicInventories;
  it.each([
    [suzano, 2024, 22327608], [vale, 2025, 494900000], [movida, 2024, 2005472.013],
  ] as const)("preserva o total publicado de %s", (company, year, total) => {
    expect(getTotalEmissions(publicChartSources(company, []), year)).toBeCloseTo(total, 6);
  });
  it("preserva as reduções acumuladas de 5%, 10% e 15% de S1+S2", () => {
    const rows = publicInventoryScenarios(suzano, defaultSimulationRates(), true, true);
    expect(rows.map(r => r.year)).toEqual([2027, 2028, 2029]);
    expect(rows[0].avoided).toBeCloseTo(142855.4, 6);
    expect(rows[1].avoided).toBeCloseTo(285710.8, 6);
    expect(rows[2].avoided).toBeCloseTo(428566.2, 6);
    expect(rows[2].total).toBeCloseTo(21899041.8, 6);
  });
  it("não modifica o escopo 3", () => {
    expect(publicInventoryScenarios(vale, defaultSimulationRates(), true, true).map(r => r.scope3)).toEqual([487100000, 487100000, 487100000]);
  });
  it("escala a intensidade operacional publicada sem inventar produção", () => {
    expect(publicInventoryScenarios(suzano, defaultSimulationRates(), true, true)[2].intensity).toBeCloseTo(0.17391, 8);
    expect(publicInventoryScenarios(vale, defaultSimulationRates(), true, true)[2].intensity).toBeCloseTo(0.01564, 8);
  });
  it("não calcula a intensidade da Movida sem indicador publicado", () => {
    expect(publicInventoryScenarios(movida, defaultSimulationRates(), true, true).every(r => r.intensity === null)).toBe(true);
  });
  it("desmarcar os escopos iguala o cenário à base real", () => {
    const rows = publicInventoryScenarios(suzano, defaultSimulationRates(), false, false);
    expect(rows[2].total).toBe(22327608);
    expect(rows[2].avoided).toBe(0);
    expect(rows[2].intensity).toBeCloseTo(0.2046, 8);
  });
  it("permite reduzir só o escopo 1", () => {
    const row = publicInventoryScenarios(movida, { 2027: 10 }, true, false)[0];
    expect(row.avoided).toBeCloseTo(163.1812, 8);
    expect(row.scope2).toBe(921.682);
  });
  it("mantém biogênico separado e não cria inventários em 2026", () => {
    expect(suzano.biogenic).toBe(22482537);
    expect(movida.biogenic).toBeCloseTo(748776.009, 6);
    expect(vale.biogenic).toBeNull();
    const sources = publicChartSources(suzano, publicInventoryScenarios(suzano, defaultSimulationRates(), true, true));
    expect(Object.keys(sources[0].years)).toEqual(["2024", "2027", "2028", "2029"]);
    expect(getTotalEmissions(sources, 2024)).toBe(22327608);
  });
});