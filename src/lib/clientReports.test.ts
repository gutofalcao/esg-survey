import { describe, expect, it } from "vitest";
import { buildClientReport, clientReportIntensity, type ClientReportRows } from "./clientReports";
import type { Organization } from "@/contexts/OrganizationContext";
import { getTotalEmissions, getBiomassTotal } from "@/data/ghgData";

const org: Organization = { id: "cliente-a", name: "Cliente A", cnpj: "", sector: "", consolidation_approach: "controle_operacional", base_year: 2027, inventory_years: [2027, 2028], responsible_person: "Responsável A", responsible_email: "", logo_path: "cliente-a/logo.png", created_by: null };
const source: ClientReportRows["sources"][number] = { id: "fonte-a", organization_id: org.id, scope: 1, category_id: "combustao_movel", source: "Combustível", description: "", gas: "CO2", input_unit: "L", emission_factor: 1, emission_factor_unit: "kg/L", gwp: 1, is_biomass: false, methodology: "", monitoring_frequency: "anual", created_at: "", updated_at: "", deleted_at: null, deleted_by: null, years: { 2027: { activityData: 1000, emission: 1 }, 2028: { activityData: 2000, emission: 2 } } };
const rows: ClientReportRows = { sources: [source], actions: [], targets: [], production: [], certificates: [] };

describe("relatórios por cliente", () => {
  it("usa somente o inventário e o logotipo da empresa selecionada", () => {
    const report = buildClientReport(org, { ...rows, sources: [source, { ...source, id: "outra", organization_id: "cliente-b" }] }, [2027]);
    expect(report.sources.map(item => item.id)).toEqual(["fonte-a"]);
    expect(report.companyInfo.logoPath).toBe("cliente-a/logo.png");
    expect(report.companyInfo.name).toBe("Cliente A");
    expect(report.companyInfo.responsiblePerson).toBe("Responsável A");
  });
  it("preserva anos futuros escolhidos e exclui dados dos anos não selecionados", () => {
    const report = buildClientReport(org, rows, [2028, 2028, 2030]);
    expect(report.companyInfo.inventoryYears).toEqual([2028]);
    expect(report.sources[0].years).toEqual({ 2028: { activityData: 2000, emission: 2 } });
  });
  it("exclui registros cancelados de todas as seções e produção de outros clientes", () => {
    const stamp = { created_at: "", updated_at: "", deleted_at: null, deleted_by: null, organization_id: org.id };
    const production = { ...stamp, id: "p", year: 2027, volume: 10, unit: "t", description: "" };
    const report = buildClientReport(org, { ...rows,
      sources: [{ ...source, deleted_at: "2026-12-02" }],
      production: [production, { ...production, id: "outro", organization_id: "cliente-b" }, { ...production, id: "cancelado", deleted_at: "2026-12-02" }],
      actions: [{ ...stamp, deleted_at: "2026-12-02", id: "a", title: "Ação", description: "", scope: 1, category_id: "", estimated_reduction: 1, status: "planejada", deadline: "", responsible: "", investment_brl: 0 }],
      targets: [{ ...stamp, deleted_at: "2026-12-02", id: "t", scope: 1, base_year: 2027, target_year: 2028, reduction_percent: 10, type: "absoluta", intensity_metric: null }],
      certificates: [{ ...stamp, deleted_at: "2026-12-02", id: "c", file_name: "c.pdf", file_path: "", certificate_type: "", issuing_body: "", issue_date: null, expiry_date: null, notes: "" }],
    }, [2027]);
    expect(report.sources).toEqual([]);
    expect(report.actions).toEqual([]);
    expect(report.targets).toEqual([]);
    expect(report.certificates).toEqual([]);
    expect(report.production.map(item => item.id)).toEqual(["p"]);
  });
  it("mantém o CO₂ biogênico separado do inventário total", () => {
    const report = buildClientReport(org, { ...rows, sources: [source, { ...source, id: "biomassa", is_biomass: true }] }, [2027]);
    expect(getTotalEmissions(report.sources, 2027)).toBe(1);
    expect(getBiomassTotal(report.sources, 2027)).toBe(1);
  });
  it("preserva o método antigo de mercado e calcula localização com o fator da rede", () => {
    const legacy = { ...source, id: "irec", scope: 2, category_id: "eletricidade_mercado_livre", input_unit: "MWh",
      emission_factor: 0, emission_factor_unit: "tCO2/MWh", methodology: "GHG Protocol Scope 2 - Market-based",
      years: { 2027: { activityData: 1000, emission: 0 } } };
    const report = buildClientReport(org, { ...rows, sources: [legacy] }, [2027], { 2027: 0.05 });
    expect(report.sources[0].years[2027]).toMatchObject({ emission: 50, emissionFactor: 0.05, marketEmission: 0, marketEmissionFactor: 0 });
  });
  it("recusa relatório sem ano válido", () => {
    expect(() => buildClientReport(org, rows, [])).toThrow();
    expect(() => buildClientReport(org, rows, [2030])).toThrow();
  });
  it("calcula intensidade com toneladas cadastradas e não inventa produção", () => {
    const report = buildClientReport(org, rows, [2027]);
    expect(clientReportIntensity(report.sources, [{ year: 2027, volume: 10, unit: "toneladas" }], 2027)).toBe(0.1);
    expect(clientReportIntensity(report.sources, [{ year: 2027, volume: 10, unit: "t" }], 2027)).toBe(0.1);
    expect(clientReportIntensity(report.sources, [{ year: 2028, volume: 10, unit: "t" }], 2027)).toBeNull();
    expect(clientReportIntensity(report.sources, [{ year: 2027, volume: 0, unit: "t" }], 2027)).toBeNull();
    expect(clientReportIntensity(report.sources, [{ year: 2027, volume: 10, unit: "unidades" }], 2027)).toBeNull();
  });
});