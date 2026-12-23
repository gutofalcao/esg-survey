import { describe, expect, it } from "vitest";
import { blendShare, DIESEL_BLEND, GASOLINE_BLEND } from "@/data/fuelBlends";
import { ALL_FUELS } from "@/data/fuelDatabase";
import type { EmissionSource, ReductionTarget } from "@/data/ghgData";
import { sourceTotals } from "./adminTotals";
import { authErrorMessage } from "./authErrors";
import { BIOGENIC_SUFFIX, biogenicPair } from "./biogenicPair";
import { chunk, niceMax } from "./chartScale";
import { formatDateOnly, isExpiredOn, todayIso } from "./dates";
import { latestYearWithData } from "./inventoryYears";
import { gwpForGas, recalculateYears } from "./emissionMath";
import { countedEntries, monthlyTonnes, percentChange } from "./periodMath";
import { mergeFuels, mergeGridFactors, type FuelRow } from "./referenceMerge";
import { referencePayload } from "./referencePayload";
import { targetProgress } from "./targetProgress";
import { editableScope2Source, pendingLocationYear, scope2YearTotals } from "./scope2";
import { suggestedYearFactor, usesYearFactors } from "./yearFactors";
import { parseYearInputs } from "./yearInputs";

const src = (over: Partial<EmissionSource> = {}): EmissionSource => ({
  id: "a", scope: 1, categoryId: "combustao_movel", source: "Frota", description: "", gas: "CO2",
  inputUnit: "L", emissionFactor: 1, emissionFactorUnit: "kgCO2/L", gwp: 1, years: {}, isBiomass: false, methodology: "", ...over,
});
const year = (emission: number) => ({ activityData: emission, emission });

describe("misturas obrigatórias", () => {
  it("usa a média do ano e sinaliza estimativa", () => {
    expect(blendShare(GASOLINE_BLEND, 2025)).toEqual({ percent: 28.25, estimated: false });
    expect(blendShare(GASOLINE_BLEND, 2027).estimated).toBe(true);
    expect(blendShare(DIESEL_BLEND, 2027)).toEqual({ percent: 15, estimated: true });
    expect(blendShare(DIESEL_BLEND, 2019)).toEqual({ percent: 10, estimated: true });
  });
});

describe("bases de cálculo do painel", () => {
  const gasoline = ALL_FUELS.find(f => f.id === "gasolina_c")!;
  const row: FuelRow = { ...gasoline, key: gasoline.id, density: null, co2_biogenic: null, is_active: true };
  it("valor legado mantém a mistura por ano, fator próprio prevalece e inativo some", () => {
    expect(mergeFuels([gasoline], [{ ...row, co2_ef: 1.8634 }])[0].blend).toBeDefined();
    expect(mergeFuels([gasoline], [{ ...row, co2_ef: 1.5 }])[0].co2_ef).toBe(1.5);
    expect(mergeFuels([gasoline], [{ ...row, co2_ef: 1.5 }])[0].blend).toBeUndefined();
    expect(mergeFuels([gasoline], [{ ...row, is_active: false }])).toEqual([]);
    expect(mergeFuels([gasoline], [{ ...row, ch4_ef: 0.5 }])[0]).toMatchObject({ ch4_ef: 0.5, blend: gasoline.blend });
  });
  it("SIN: cadastro do painel prevalece por ano e inativo deixa o ano sem fator", () => {
    expect(mergeGridFactors({ 2023: 0.0385, 2024: 0.0545 }, [{ year: 2024, factor_tco2_mwh: 0.06, is_active: true }, { year: 2023, factor_tco2_mwh: 1, is_active: false }])).toEqual({ 2024: 0.06 });
  });
  it("recusa fator do SIN digitado em kg/MWh, em branco ou com ano inválido", () => {
    const grid = (over: object) => referencePayload("ref_grid_factors", { year: 2026, factor_tco2_mwh: "0,05", source: "MCTI", ...over });
    expect(grid({})).toMatchObject({ error: null, payload: { year: 2026, factor_tco2_mwh: 0.05 } });
    expect(grid({ factor_tco2_mwh: 54.5 }).error).toBeTruthy();
    expect(grid({ factor_tco2_mwh: "" }).error).toBeTruthy();
    expect(grid({ year: 26 }).error).toBeTruthy();
  });
});

describe("fator por ano na edição", () => {
  const refs = { sinFactors: { 2024: 0.0545 }, fuels: ALL_FUELS, gwp: { CH4: 28, N2O: 265 } };
  it("eletricidade propõe o SIN do ano e não repete outro ano quando falta", () => {
    const grid = src({ scope: 2, categoryId: "eletricidade", inputUnit: "MWh", emissionFactorUnit: "tCO2/MWh", emissionFactor: 0.0385 });
    expect(usesYearFactors(grid)).toBe(true);
    expect(suggestedYearFactor(grid, 2024, refs)).toBe(0.0545);
    expect(suggestedYearFactor(grid, 2026, refs)).toBeNull();
  });
  it("fonte comum e energia térmica usam um único fator", () => {
    expect(usesYearFactors(src())).toBe(false);
    expect(usesYearFactors(src({ scope: 2, categoryId: "energia_termica", inputUnit: "MWh" }))).toBe(false);
  });
});

describe("edição sem perder a base de cálculo", () => {
  it("fonte antiga só de mercado pede o fator de localização e preserva o de mercado", () => {
    const legacy = src({ scope: 2, categoryId: "eletricidade_mercado_livre", inputUnit: "MWh", emissionFactor: 0.02, emissionFactorUnit: "tCO2/MWh", years: { 2026: { activityData: 100, emission: 2 } } });
    const editable = editableScope2Source(legacy);
    expect(suggestedYearFactor(editable, 2026, { sinFactors: {}, fuels: [], gwp: {} })).toBeNull();
    expect(pendingLocationYear(editable.years)).toBe("2026");
    const years = recalculateYears(editable, { emissionFactor: 0.02, activity: { 2026: 200 }, yearFactors: { 2026: 0.05 } });
    expect(years[2026]).toEqual({ activityData: 200, emission: 10, emissionFactor: 0.05, marketEmissionFactor: 0.02, marketEmission: 4 });
    expect(pendingLocationYear(years)).toBeUndefined();
  });
  it("trocar o gás recalcula com o novo GWP, exceto quando o fator já está em CO₂e", () => {
    const table = { CO2: 1, CH4: 28 };
    const source = src({ years: { 2026: { activityData: 1000, emission: 1 } } });
    expect(gwpForGas(source, "CH4", table)).toBe(28);
    expect(recalculateYears(source, { emissionFactor: 1, activity: { 2026: 1000 }, gwp: 28 })[2026].emission).toBe(28);
    expect(gwpForGas(src({ emissionFactorUnit: "kgCO2e/L" }), "CH4", table)).toBe(1);
  });
});

describe("energia térmica no Escopo 2", () => {
  it("usa o fator do fornecedor nos dois métodos e não bloqueia o total de mercado", () => {
    const steam = src({ scope: 2, categoryId: "energia_termica", inputUnit: "t", emissionFactor: 200, emissionFactorUnit: "kgCO2e/t", years: { 2026: { activityData: 10, emission: 2 } } });
    expect(scope2YearTotals([steam], 2026)).toMatchObject({ locationBased: 2, marketBased: 2, missingMarketSources: 0 });
  });
});

describe("dados por ano", () => {
  it("branco é ausência, zero é dado e negativo é erro", () => {
    expect(parseYearInputs({ 2024: "", 2025: "0", 2026: "1,5" }, [2024, 2025, 2026])).toEqual({ activity: { 2025: 0, 2026: 1.5 }, error: null });
    expect(parseYearInputs({ 2024: "-1" }, [2024]).error).toContain("2024");
    expect(parseYearInputs({}, [2024]).error).toBeTruthy();
  });
  it("o ano novo vazio não vira o ano corrente do inventário", () => {
    expect(latestYearWithData([src({ years: { 2026: year(10) } })], [2025, 2026, 2027])).toBe(2026);
    expect(latestYearWithData([], [2027])).toBeNull();
    expect(latestYearWithData([src({ years: { 2026: year(10), 2027: year(0) } })])).toBe(2026);
  });
  it("encontra o par biogênico só quando é inequívoco", () => {
    const fossil = src(), bio = src({ id: "b", isBiomass: true, source: "Frota" + BIOGENIC_SUFFIX });
    expect(biogenicPair([fossil, bio], fossil)?.id).toBe("b");
    expect(biogenicPair([fossil, bio, src({ id: "c" })], fossil)).toBeNull();
    expect(biogenicPair([fossil, bio], bio)).toBeNull();
  });
});

describe("datas sem hora", () => {
  it("não voltam um dia e valem até o fim do vencimento", () => {
    expect(formatDateOnly("2027-01-01")).toBe("01/01/2027");
    expect(todayIso(new Date(2027, 0, 1, 0, 5))).toBe("2027-01-01");
    expect(isExpiredOn("2027-01-01", "2027-01-01")).toBe(false);
    expect(isExpiredOn("2026-12-31", "2027-01-01")).toBe(true);
    expect(isExpiredOn(null)).toBe(false);
  });
});

describe("monitoramento", () => {
  const entry = (over: object) => ({ source_id: "a", year: 2026, period_type: "monthly" as const, period_index: 1, emission_kgco2e: 1000, ...over });
  it("não soma a mesma fonte em duas frequências nem o CO₂ biogênico", () => {
    const list = [entry({}), entry({ period_type: "annual", emission_kgco2e: 12000 }), entry({ source_id: "bio" })];
    expect(countedEntries(list, [src({ monitoringFrequency: "mensal" }), src({ id: "bio", isBiomass: true })])).toEqual([list[0]]);
  });
  it("divide o trimestre pelos seus meses", () => {
    expect(monthlyTonnes([entry({ period_type: "quarterly", period_index: 2, emission_kgco2e: 3000 })]).slice(2, 7)).toEqual([0, 1, 1, 1, 0]);
  });
  it("variação sem base é indefinida", () => { expect(percentChange(5, 0)).toBeNull(); expect(percentChange(5, 10)).toBe(-50); });
});

describe("andamento das metas", () => {
  const target: ReductionTarget = { id: "t", scope: 1, baseYear: 2024, targetYear: 2030, reductionPercent: 20, type: "absoluta" };
  const sources = [src({ years: { 2024: year(100), 2026: year(90) } })];
  it("usa o último ano com dados, não o calendário", () => {
    expect(targetProgress(target, sources, [], [2024, 2025, 2026, 2027])).toMatchObject({ status: "ok", year: 2026, goal: 80 });
    const result = targetProgress(target, sources, []);
    expect(result.status === "ok" && result.progress).toBeCloseTo(50, 9);
  });
  it("intensidade compara por tonelada e exige produção", () => {
    const intensity = { ...target, type: "intensidade" as const };
    expect(targetProgress(intensity, sources, []).status).toBe("missing");
    const result = targetProgress(intensity, sources, [{ year: 2024, volume: 100, unit: "toneladas" }, { year: 2026, volume: 100, unit: "t" }]);
    expect(result.status === "ok" && result.reductionPercent).toBeCloseTo(10, 9);
  });
});

describe("apoio", () => {
  it("painel geral soma só o último ano com dados e ignora biogênico", () => {
    const row = (years: object, is_biomass = false) => ({ organization_id: "o", years, is_biomass, updated_at: "2026-01-01" });
    expect(sourceTotals([row({ 2025: { emission: 10 }, 2026: { emission: 7 } }), row({ 2026: { emission: 99 } }, true)]).get("o")).toMatchObject({ count: 2, year: 2026, emission: 7 });
  });
  it("erros de autenticação saem em português, sem o texto original", () => {
    expect(authErrorMessage({ code: "invalid_credentials", message: "Invalid login credentials" })).toBe("E-mail ou senha incorretos.");
    expect(authErrorMessage({ message: "boom" })).not.toContain("boom");
  });
  it("eixo em números redondos sem achatar valores pequenos", () => {
    expect(niceMax(3)).toBe(4);
    expect(niceMax(101)).toBe(200);
    expect(niceMax(0.013)).toBeCloseTo(0.02, 9);
    expect(niceMax(0)).toBe(1);
    expect(chunk([1, 2, 3], 2)).toEqual([[1, 2], [3]]);
  });
});
