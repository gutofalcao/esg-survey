import { describe, it, expect } from "vitest";
import { parseImportRows, parseNumber, parseCategory, parseGas } from "./importSources";

let n = 0;
const id = () => `id-${++n}`;
const base = {
  Escopo: 1, Categoria: "Combustão Estacionária", Fonte: "Caldeira", Gás: "CO2",
  "Unidade do dado": "L", "Fator de emissão": "2,603", "Unidade do fator": "kgCO2/L", GWP: "",
};

describe("importação de planilha", () => {
  it("lê números no formato brasileiro", () => {
    expect(parseNumber("1.250,5")).toBe(1250.5);
    expect(parseNumber("1.000")).toBe(1000);
    expect(parseNumber("2.5")).toBe(2.5);
    expect(parseNumber(2.603)).toBe(2.603);
    expect(parseNumber("")).toBeNull();
  });
  it("aceita categoria por nome, código ou número do Escopo 3", () => {
    expect(parseCategory(3, "Viagens a Negócios")).toBe("3.6");
    expect(parseCategory(3, "6")).toBe("3.6");
    expect(parseCategory(1, "combustao_movel")).toBe("combustao_movel");
    expect(parseCategory(2, "Combustão Móvel")).toBeNull();
  });
  it("aceita gás com subscrito", () => {
    expect(parseGas("CO₂")).toBe("CO2");
    expect(parseGas("SF6")).toBe("SF6");
  });
  it("agrupa anos da mesma fonte e calcula (DA × FE × GWP) / 1000", () => {
    const r = parseImportRows([
      { ...base, Ano: 2024, "Dado de atividade": "1.000" },
      { ...base, Ano: 2025, "Dado de atividade": 2000 },
    ], [2024, 2025], id);
    expect(r.errors).toEqual([]);
    expect(r.sources).toHaveLength(1);
    expect(r.sources[0].gwp).toBe(1);
    expect(r.sources[0].years[2024].emission).toBeCloseTo(2.603, 6);
    expect(r.sources[0].years[2025].emission).toBeCloseTo(5.206, 6);
  });
  it("usa o GWP AR5 padrão do gás quando a célula está vazia", () => {
    const r = parseImportRows([{ ...base, Gás: "CH4", "Fator de emissão": 1, Ano: 2024, "Dado de atividade": 1000 }], [2024], id);
    expect(r.sources[0].gwp).toBe(28);
    expect(r.sources[0].years[2024].emission).toBe(28);
  });
  it("marca biomassa para separar o CO₂ biogênico", () => {
    const r = parseImportRows([{ ...base, "Biomassa (S/N)": "S", Ano: 2024, "Dado de atividade": 1 }], [2024], id);
    expect(r.sources[0].isBiomass).toBe(true);
  });
  it("rejeita ano fora do inventário, escopo inválido e ano repetido", () => {
    const r = parseImportRows([
      { ...base, Ano: 2019, "Dado de atividade": 1 },
      { ...base, Escopo: 4, Ano: 2024, "Dado de atividade": 1 },
      { ...base, Ano: 2024, "Dado de atividade": 1 },
      { ...base, Ano: 2024, "Dado de atividade": 2 },
    ], [2024], id);
    expect(r.errors.map(e => e.row)).toEqual([2, 3, 5]);
    expect(r.sources).toHaveLength(1);
  });
  it("ignora linhas vazias", () => {
    const r = parseImportRows([{}, { Escopo: "" }], [2024], id);
    expect(r.rowsRead).toBe(0);
    expect(r.errors).toEqual([]);
  });
});
