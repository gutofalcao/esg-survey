import {
  EmissionSource, GHGGas, GHG_GASES, DEFAULT_GWP,
  SCOPE1_CATEGORIES, SCOPE2_CATEGORIES, SCOPE3_CATEGORIES,
} from "@/data/ghgData";
import { emissionTonnes, factorMass } from "@/lib/emissionMath";
import { scope2YearEntry } from "@/lib/scope2";

/** Cabeçalhos da aba "Importacao" da planilha modelo (ordem de exibição). */
export const IMPORT_HEADERS = [
  "Escopo", "Categoria", "Fonte", "Descrição", "Gás", "Unidade do dado",
  "Fator de emissão", "Unidade do fator", "GWP", "Biomassa (S/N)", "Metodologia",
  "Ano", "Dado de atividade", "Fator de mercado (tCO2/MWh)", "Instrumento de mercado",
] as const;

export interface ImportError { row: number; message: string }
export interface ImportResult { sources: EmissionSource[]; errors: ImportError[]; rowsRead: number }

const strip = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Números em texto seguem o padrão brasileiro: "1.250,5" e "1.000" (milhar); "1250.5" também é aceito. Células numéricas do Excel são lidas diretamente. */
export function parseNumber(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (v === null || v === undefined) return null;
  let s = String(v).trim().replace(/\s/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Texto como "2.603" pode ser 2,603 ou 2603: em um fator de emissão a diferença é de mil vezes. */
export function isAmbiguousNumber(v: unknown): boolean {
  return typeof v === "string" && /^[1-9]\d{0,2}\.\d{3}$/.test(v.trim());
}

const UNIT_ALIASES: Record<string, string> = {
  l: "L", litro: "L", litros: "L", m3: "m3", "m³": "m3", kg: "kg", t: "t", ton: "t", tonelada: "t", toneladas: "t",
  kwh: "kWh", mwh: "MWh", km: "km", tkm: "tkm", "passageiro-km": "passageiro_km", passageiro_km: "passageiro_km", pkm: "passageiro_km",
  unidade: "unidade", unidades: "unidade", tco2e: "tCO2e", "tco₂e": "tCO2e",
};
/** Unidade do dado na grafia usada pelo aplicativo; unidades desconhecidas são mantidas como digitadas. */
export function parseUnit(v: unknown): string {
  const raw = String(v ?? "").trim();
  return UNIT_ALIASES[raw.toLowerCase().replace(/\s/g, "")] ?? raw;
}

const GAS_ALIASES: Record<string, GHGGas> = {
  co2: "CO2", "co₂": "CO2", ch4: "CH4", "ch₄": "CH4", n2o: "N2O", "n₂o": "N2O",
  hfc: "HFCs", hfcs: "HFCs", pfc: "PFCs", pfcs: "PFCs", sf6: "SF6", "sf₆": "SF6", nf3: "NF3", "nf₃": "NF3",
};

export function parseGas(v: unknown): GHGGas | null {
  const s = strip(String(v ?? "")).replace(/[\s-]/g, "");
  if (GAS_ALIASES[s]) return GAS_ALIASES[s];
  return (GHG_GASES as readonly string[]).find(g => g.toLowerCase() === s) as GHGGas ?? null;
}

const CATS: Record<1 | 2 | 3, readonly { id: string; label: string }[]> = {
  1: SCOPE1_CATEGORIES, 2: SCOPE2_CATEGORIES, 3: SCOPE3_CATEGORIES,
};

/** Aceita o código ("combustao_movel", "3.6", "6") ou o nome ("Combustão Móvel", "Viagens a Negócios"). */
export function parseCategory(scope: 1 | 2 | 3, v: unknown): string | null {
  const raw = String(v ?? "").trim();
  if (!raw) return null;
  const s = strip(raw);
  const list = CATS[scope];
  for (const c of list) {
    const label = strip(c.label);
    const bare = label.replace(/^\d+\s*-\s*/, "");
    if (strip(c.id) === s || label === s || bare === s) return c.id;
  }
  if (scope === 3 && /^\d{1,2}$/.test(s) && list.some(c => c.id === `3.${s}`)) return `3.${s}`;
  return null;
}

const get = (row: Record<string, unknown>, header: string): unknown => {
  if (header in row) return row[header];
  const target = strip(header);
  const k = Object.keys(row).find(key => strip(key) === target);
  return k ? row[k] : undefined;
};

/**
 * Converte as linhas da planilha em fontes de emissão. Cada linha é uma fonte × ano;
 * linhas com mesma fonte/categoria/gás são agrupadas em uma única fonte com vários anos.
 * Emissão em tCO₂e: fator em kg é dividido por 1000; fator em t (ex.: tCO2/MWh) não; dado já em tCO2e é repetido.
 */
export function parseImportRows(
  rows: Record<string, unknown>[],
  allowedYears: number[],
  newId: () => string = () => crypto.randomUUID(),
  gwpOf: (gas: GHGGas) => number = gas => DEFAULT_GWP[gas],
): ImportResult {
  const errors: ImportError[] = [];
  const groups = new Map<string, EmissionSource>();
  let rowsRead = 0;

  rows.forEach((row, i) => {
    const line = i + 2; // linha 1 = cabeçalho
    const values = IMPORT_HEADERS.map(h => get(row, h));
    if (values.every(v => v === undefined || v === null || String(v).trim() === "")) return;
    rowsRead++;
    const fail = (message: string) => errors.push({ row: line, message });

    const scopeN = parseNumber(get(row, "Escopo"));
    if (scopeN !== 1 && scopeN !== 2 && scopeN !== 3) return fail("Escopo deve ser 1, 2 ou 3.");
    const scope = scopeN as 1 | 2 | 3;
    const categoryId = parseCategory(scope, get(row, "Categoria"));
    if (!categoryId) return fail(`Categoria "${get(row, "Categoria") ?? ""}" não existe no Escopo ${scope}.`);
    const source = String(get(row, "Fonte") ?? "").trim();
    if (!source) return fail("Informe o nome da fonte.");
    const gas = parseGas(get(row, "Gás"));
    if (!gas) return fail(`Gás "${get(row, "Gás") ?? ""}" inválido. Use CO2, CH4, N2O, HFCs, PFCs, SF6 ou NF3.`);
    const inputUnit = parseUnit(get(row, "Unidade do dado"));
    if (!inputUnit) return fail("Informe a Unidade do dado (ex.: L, m3, kg, t, MWh ou tCO2e).");
    const direct = inputUnit === "tCO2e";

    // Dado já em tCO₂e é a própria emissão: fator e GWP não se aplicam.
    const efRaw = get(row, "Fator de emissão");
    if (!direct && isAmbiguousNumber(efRaw)) return fail(`Fator de emissão "${efRaw}" é ambíguo. Use vírgula para decimais (ex.: 2,603).`);
    const ef = direct ? 1 : parseNumber(efRaw);
    if (ef === null || ef < 0) return fail("Fator de emissão ausente ou inválido.");
    const emissionFactorUnit = direct ? "tCO2e/tCO2e" : String(get(row, "Unidade do fator") ?? "").trim();
    if (!/^(kg|t)/i.test(emissionFactorUnit)) return fail(`Unidade do fator "${emissionFactorUnit}" inválida. Comece por kg ou t (ex.: kgCO2/L, tCO2/MWh).`);
    const gwpRaw = get(row, "GWP");
    const gwp = direct ? 1 : gwpRaw === undefined || String(gwpRaw).trim() === "" ? gwpOf(gas) : parseNumber(gwpRaw);
    if (gwp === null || gwp <= 0) return fail("GWP inválido.");

    const year = parseNumber(get(row, "Ano"));
    if (year === null || !Number.isInteger(year)) return fail("Ano inválido.");
    if (!allowedYears.includes(year)) return fail(`O ano ${year} não está entre os anos do inventário da empresa.`);
    const activity = parseNumber(get(row, "Dado de atividade"));
    if (activity === null || activity < 0) return fail("Dado de atividade ausente ou negativo.");

    const biomassText = strip(String(get(row, "Biomassa (S/N)") ?? ""));
    const isBiomass = ["s", "sim", "x", "true", "1"].includes(biomassText);
    if (!isBiomass && !["", "n", "nao", "false", "0"].includes(biomassText)) return fail(`Biomassa "${biomassText}" inválida. Use S ou N.`);
    if (isBiomass && gas !== "CO2") return fail("Somente o CO₂ biogênico é marcado como biomassa; CH₄ e N₂O entram nos totais (use N).");

    const marketRaw = get(row, "Fator de mercado (tCO2/MWh)");
    const hasMarket = marketRaw !== undefined && String(marketRaw).trim() !== "";
    const marketFactor = hasMarket ? parseNumber(marketRaw) : null;
    if (hasMarket && marketFactor === null) return fail(`Fator de mercado "${marketRaw}" não é um número.`);
    if (marketFactor !== null && (marketFactor < 0 || scope !== 2 || inputUnit !== "MWh")) return fail("O fator de mercado deve ser não negativo e usado somente com eletricidade do Escopo 2 em MWh.");
    if (marketFactor !== null && emissionFactorUnit.replace("₂", "2").toLowerCase().replace(/\s/g, "") !== "tco2/mwh") return fail("No reporte duplo importado, a Unidade do fator de localização deve ser tCO2/MWh.");
    const marketInstrument = String(get(row, "Instrumento de mercado") ?? "").trim();
    if (marketFactor !== null && !marketInstrument) return fail("Informe o Instrumento de mercado: contrato, fornecedor ou certificado do fator de mercado.");

    const key = sourceMatchKey({ scope, categoryId, source, gas, isBiomass });
    let src = groups.get(key);
    if (!src) {
      src = {
        id: newId(), scope, categoryId, source, gas, inputUnit, isBiomass,
        description: String(get(row, "Descrição") ?? "").trim(),
        emissionFactor: ef,
        emissionFactorUnit,
        gwp,
        methodology: String(get(row, "Metodologia") ?? "").trim(),
        years: {},
      };
      groups.set(key, src);
    } else if (!sameBasis(src, { inputUnit, emissionFactorUnit, gwp })) {
      return fail(`A fonte "${source}" aparece com outra unidade, unidade de fator ou GWP. Use um nome diferente para cada uma.`);
    }
    if (src.years[year]) return fail(`Ano ${year} repetido para a fonte "${source}".`);
    // O fator fica guardado em cada ano, pois pode mudar de um ano para outro (ex.: SIN).
    src.years[year] = marketFactor === null
      ? { activityData: activity, emission: emissionTonnes(activity, { ...src, emissionFactor: ef }), ...(direct ? {} : { emissionFactor: ef }) }
      : scope2YearEntry(activity, ef, marketFactor, marketInstrument);
  });

  const sources = [...groups.values()].map(withReferenceFactor);
  return { sources, errors, rowsRead };
}

/** O fator da fonte é o do ano mais recente; se todos os anos usam o mesmo, ele não é repetido por ano. */
function withReferenceFactor(source: EmissionSource): EmissionSource {
  const years = Object.keys(source.years).map(Number);
  const factors = new Set(years.map(year => source.years[year].emissionFactor));
  const emissionFactor = source.years[Math.max(...years)].emissionFactor ?? source.emissionFactor;
  if (factors.size > 1 || source.scope === 2) return { ...source, emissionFactor };
  return {
    ...source, emissionFactor,
    years: Object.fromEntries(years.map(year => {
      const { emissionFactor: _same, ...entry } = source.years[year];
      return [year, entry];
    })),
  };
}

type Basis = Pick<EmissionSource, "inputUnit" | "emissionFactorUnit" | "gwp">;
const sameBasis = (a: Basis, b: Basis) =>
  parseUnit(a.inputUnit) === parseUnit(b.inputUnit) && factorMass(a.emissionFactorUnit) === factorMass(b.emissionFactorUnit) && a.gwp === b.gwp;

/**
 * Junta os anos importados a uma fonte já cadastrada. Devolve null quando a unidade ou o GWP diferem:
 * misturar os dois deixaria na mesma fonte anos calculados em bases incompatíveis.
 */
export function mergeImportedSource(existing: EmissionSource, imported: EmissionSource): EmissionSource | null {
  if (!sameBasis(existing, imported)) return null;
  const years = Object.fromEntries(Object.entries(imported.years).map(([year, entry]) => {
    const factor = entry.emissionFactor ?? imported.emissionFactor;
    return [year, factor === existing.emissionFactor && entry.emissionFactor === undefined ? entry : { ...entry, emissionFactor: factor }];
  }));
  return { ...existing, years: { ...existing.years, ...years } };
}

/** Chave para identificar a mesma fonte já cadastrada (mesmo escopo, categoria, nome, gás e natureza biogênica). */
export function sourceMatchKey(s: Pick<EmissionSource, "scope" | "categoryId" | "source" | "gas" | "isBiomass">): string {
  return [s.scope, s.categoryId, strip(s.source), s.gas, s.isBiomass ? "bio" : ""].join("|");
}
