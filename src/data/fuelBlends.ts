// ========== Misturas obrigatórias de biocombustível no Brasil ==========
// Gasolina C = gasolina A + etanol anidro; diesel comercial = diesel A + biodiesel (B100).
// O percentual muda por resolução do CNPE, inclusive no meio do ano: aqui fica a média do ano civil,
// ponderada pelos meses de vigência. Atualize a tabela quando a regra mudar.

export interface FuelBlend {
  /** Fator de CO₂ do componente fóssil puro (kgCO₂/L). */
  fossilCo2: number;
  /** Fator de CO₂ biogênico do componente renovável puro (kgCO₂/L). */
  renewableCo2: number;
  renewableName: string;
  /** Percentual em volume do componente renovável, média do ano. */
  shares: Record<number, number>;
}

export const GASOLINE_BLEND: FuelBlend = {
  fossilCo2: 2.212, renewableCo2: 1.526, renewableName: "etanol anidro",
  shares: {
    2016: 27, 2017: 27, 2018: 27, 2019: 27, 2020: 27, 2021: 27, 2022: 27, 2023: 27, 2024: 27,
    2025: 28.25, // E27 até julho; E30 a partir de agosto
    2026: 30.83, // E30 até julho; E32 a partir de agosto (medida temporária, sujeita a prorrogação)
    2027: 32,
  },
};

export const DIESEL_BLEND: FuelBlend = {
  fossilCo2: 2.603, renewableCo2: 2.431, renewableName: "biodiesel",
  shares: {
    2022: 10,
    2023: 11.5, // B10 até março; B12 a partir de abril
    2024: 13.67, // B12 até fevereiro; B14 a partir de março
    2025: 14.42, // B14 até julho; B15 a partir de agosto
    2026: 15,
  },
};

/** Percentual do ano; fora da tabela usa o ano conhecido mais próximo e sinaliza que é uma estimativa. */
export function blendShare(blend: FuelBlend, year: number): { percent: number; estimated: boolean } {
  const known = blend.shares[year];
  // 2027 repete a regra vigente em dezembro de 2026, ainda sem confirmação para o ano inteiro.
  if (known !== undefined) return { percent: known, estimated: year >= 2027 };
  const years = Object.keys(blend.shares).map(Number).sort((a, b) => a - b);
  const nearest = year < years[0] ? years[0] : years.filter(y => y < year).pop() ?? years[0];
  return { percent: blend.shares[nearest], estimated: true };
}

/** Fatores de CO₂ fóssil e biogênico de um litro da mistura vendida no ano. */
export function blendedCo2(blend: FuelBlend, year: number): { co2_ef: number; co2_biogenic: number } {
  const renewable = blendShare(blend, year).percent / 100;
  return { co2_ef: blend.fossilCo2 * (1 - renewable), co2_biogenic: blend.renewableCo2 * renewable };
}
