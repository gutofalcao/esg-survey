// @vitest-environment node
import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { EmissionSource } from "@/data/ghgData";
import { exportInventoryPdf } from "./exportPdf";

const src = (over: Partial<EmissionSource>): EmissionSource => ({
  id: Math.random().toString(), scope: 1, categoryId: "combustao_movel", source: "Frota", description: "", gas: "CO2",
  inputUnit: "L", emissionFactor: 2.6, emissionFactorUnit: "kgCO2/L", gwp: 1, years: {}, isBiomass: false, methodology: "IPCC 2006 → PBGHGP", ...over,
});
const company = {
  name: "Empresa Teste", cnpj: "", sector: "", responsiblePerson: "", responsibleEmail: "", baseYear: 2020,
  consolidationApproach: "controle_operacional" as const, inventoryYears: [2027, 2020, 2021, 2022, 2023, 2024, 2025, 2026], logoPath: null,
};

const build = async (sources: EmissionSource[], extra: object = {}) => {
  const { blob } = await exportInventoryPdf({ sources, actions: [], targets: [], companyInfo: company, ...extra }, { mode: "blob" });
  return blob!;
};

describe("relatório PDF", () => {
  it("é gerado com muitos anos, ano novo vazio, biogênico, produção parcial e datas", async () => {
    const years = Object.fromEntries([2020, 2021, 2022, 2023, 2024, 2025, 2026].map((y, i) => [y, { activityData: 1000 + i * 100, emission: 30 - i }]));
    const blob = await build([
      src({ years }), src({ source: "Frota — CO₂ biogênico", isBiomass: true, years }),
      src({ scope: 2, categoryId: "eletricidade", source: "Matriz", inputUnit: "MWh", emissionFactorUnit: "tCO2/MWh", years }),
      src({ scope: 3, categoryId: "categoria_antiga", source: "Legado", years }),
    ], {
      production: [{ year: 2024, volume: 100, unit: "toneladas" }, { year: 2026, volume: 120, unit: "toneladas" }],
      targets: [{ id: "t", scope: 1, baseYear: 2020, targetYear: 2030, reductionPercent: 20, type: "absoluta" }],
      certificates: [{ file_name: "a.pdf", certificate_type: "iso_14064", issuing_body: "X", issue_date: "2026-01-01", expiry_date: "2027-01-01" }],
    });
    expect(blob.size).toBeGreaterThan(10_000);
    if (process.env.PDF_OUT) writeFileSync(process.env.PDF_OUT, Buffer.from(await blob.arrayBuffer()));
  });
  it("é gerado para uma empresa sem nenhum lançamento", async () => {
    expect((await build([])).size).toBeGreaterThan(5_000);
  });
});
