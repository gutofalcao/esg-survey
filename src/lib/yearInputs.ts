export type YearText = Record<number, string>;

/** Número digitado em um campo; vazio é ausência de dado (null) e texto inválido é NaN. */
export function numberFrom(text: string | undefined): number | null {
  const value = (text ?? "").trim();
  return value === "" ? null : Number(value.replace(",", "."));
}

/**
 * Dados de atividade digitados por ano. Ano em branco fica de fora: ausência de lançamento não é emissão zero.
 */
export function parseYearInputs(values: YearText, years: number[]): { activity: Record<number, number>; error: string | null } {
  const activity: Record<number, number> = {};
  for (const year of years) {
    const value = numberFrom(values[year]);
    if (value === null) continue;
    if (!Number.isFinite(value) || value < 0) return { activity: {}, error: `Informe um valor igual ou maior que zero em ${year}.` };
    activity[year] = value;
  }
  if (!Object.keys(activity).length) return { activity, error: "Preencha o dado de pelo menos um ano (use 0 se a fonte existiu e não emitiu)." };
  return { activity, error: null };
}

/** Valida um fator de emissão digitado; devolve a mensagem de erro ou null. */
export function factorProblem(text: string): string | null {
  const value = numberFrom(text);
  return value === null || !Number.isFinite(value) || value <= 0 ? "Informe um fator de emissão maior que zero." : null;
}
