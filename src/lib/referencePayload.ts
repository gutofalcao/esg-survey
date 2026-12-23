type Value = string | number | boolean | null | undefined;
type TableName = "ref_emission_factors" | "ref_grid_factors" | "ref_gwp_values" | "ref_methodology_sources";

const REQUIRED_TEXT: Record<TableName, [string, string][]> = {
  ref_emission_factors: [["key", "a chave"], ["name", "o nome"], ["unit", "a unidade"], ["source", "a fonte"]],
  ref_grid_factors: [["source", "a fonte"]],
  ref_gwp_values: [["gas", "o gás"], ["reference_set", "o conjunto (AR5, AR6)"]],
  ref_methodology_sources: [["name", "o nome"]],
};
const NUMBERS: Record<TableName, [key: string, label: string, max: number][]> = {
  ref_emission_factors: [["co2_ef", "CO₂", 1e5], ["ch4_ef", "CH₄", 1e3], ["n2o_ef", "N₂O", 1e3]],
  // O fator do SIN é em tCO₂/MWh: acima de 2 é sinal de valor digitado em kg/MWh.
  ref_grid_factors: [["factor_tco2_mwh", "o fator em tCO₂/MWh", 2]],
  ref_gwp_values: [["gwp", "o GWP", 1e5]],
  ref_methodology_sources: [],
};

/** Prepara um registro das bases de cálculo para gravação; estes valores valem para todas as empresas. */
export function referencePayload(table: TableName, row: Record<string, Value>): { payload: Record<string, Value>; error: string | null } {
  const { id: _id, created_at: _created, updated_at: _updated, ...payload } = row;
  const fail = (error: string) => ({ payload, error });
  const parse = (value: Value) => typeof value === "string" ? (value.trim() === "" ? NaN : Number(value.replace(",", "."))) : Number(value ?? NaN);

  for (const [key, label] of REQUIRED_TEXT[table]) {
    const text = String(payload[key] ?? "").trim();
    if (!text) return fail(`Informe ${label}.`);
    payload[key] = text;
  }
  for (const [key, label, max] of NUMBERS[table]) {
    const value = parse(payload[key]);
    if (!Number.isFinite(value) || value < 0 || value > max) return fail(`Informe ${label} entre 0 e ${max.toLocaleString("pt-BR")}.`);
    payload[key] = value;
  }
  if (table === "ref_gwp_values" && Number(payload.gwp) <= 0) return fail("O GWP deve ser maior que zero.");
  if (table === "ref_grid_factors") {
    const year = parse(payload.year);
    if (!Number.isInteger(year) || year < 1990 || year > 2100) return fail("Informe um ano com quatro dígitos.");
    payload.year = year;
  }
  for (const key of ["density", "co2_biogenic"]) {
    if (!(key in payload)) continue;
    if (payload[key] === "" || payload[key] == null) { payload[key] = null; continue; }
    const value = parse(payload[key]);
    if (!Number.isFinite(value) || value < 0) return fail("Densidade e CO₂ biogênico devem ser números positivos ou ficar em branco.");
    payload[key] = value;
  }
  if (payload.published_at === "") payload.published_at = null;
  return { payload, error: null };
}
