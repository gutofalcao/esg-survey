import { useState } from "react";
import { Calculator } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { YearFields } from "@/components/forms/SourceFormParts";
import type { Fuel } from "@/data/fuelDatabase";
import { blendShare } from "@/data/fuelBlends";
import { useReferenceData } from "@/hooks/useReferenceData";
import { combustionFactors, combustionSources, emissionTonnes, type CombustionInput } from "@/lib/emissionMath";
import { factorProblem, numberFrom, parseYearInputs, type YearText } from "@/lib/yearInputs";

const GROUPS: [Fuel["category"], string][] = [
  ["fossil_liquid", "Fósseis líquidos"], ["fossil_gas", "Fósseis gasosos"], ["fossil_solid", "Fósseis sólidos"], ["biomass", "Biomassa"],
];
const factor = (value: number) => value.toLocaleString("pt-BR", { maximumSignificantDigits: 5 });
const tonnes = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

/** Combustível, fator e consumo anual: parte comum às combustões estacionária e móvel. */
export function useCombustionFields(categoryId: CombustionInput["categoryId"], years: number[], defaultFuelId = "") {
  const { fuels, gwp } = useReferenceData();
  const [chosenFuelId, setFuelId] = useState("");
  const [customFactor, setCustomFactor] = useState("");
  const [yearData, setYearData] = useState<YearText>({});

  const fuelId = chosenFuelId || defaultFuelId;
  const fuel = fuels.find(f => f.id === fuelId);
  const gases = { CH4: gwp.CH4, N2O: gwp.N2O };
  const co2Factor = customFactor.trim() ? numberFrom(customFactor) ?? undefined : undefined;
  const latestYear = years[years.length - 1];

  const reset = () => { setFuelId(""); setCustomFactor(""); setYearData({}); };

  const build = (info: Pick<CombustionInput, "name" | "description"> & { methodology?: string }) => {
    if (!fuel) return { sources: [], error: "Escolha o combustível." };
    if (customFactor.trim()) {
      const problem = factorProblem(customFactor);
      if (problem) return { sources: [], error: problem };
    }
    const { activity, error } = parseYearInputs(yearData, years);
    if (error) return { sources: [], error };
    return {
      sources: combustionSources(fuel, { categoryId, ...info, methodology: info.methodology?.trim() || fuel.source, activity, co2Factor, gwp: gases }),
      error: null,
    };
  };

  const preview = (year: number, value: number) => {
    if (!fuel) return null;
    const factors = combustionFactors(fuel, year, gases, co2Factor);
    const spec = { inputUnit: fuel.unit, emissionFactorUnit: "kgCO2e", gwp: 1 };
    return (
      <>
        = {tonnes(emissionTonnes(value, { ...spec, emissionFactor: factors.fossil }))} tCO₂e
        {factors.biogenic > 0 && <span className="block font-normal text-muted-foreground">+ {tonnes(emissionTonnes(value, { ...spec, emissionFactor: factors.biogenic }))} t CO₂ biogênico</span>}
        {fuel.blend && <span className="block font-normal text-muted-foreground">{blendLabel(fuel, year)}</span>}
      </>
    );
  };

  const reference = fuel ? combustionFactors(fuel, latestYear, { CH4: 0, N2O: 0 }) : null;

  const fields = (
    <>
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor={`${categoryId}-fuel`}>Combustível *</Label>
          <Select value={fuelId} onValueChange={value => { setFuelId(value); setCustomFactor(""); }}>
            <SelectTrigger id={`${categoryId}-fuel`}><SelectValue placeholder="Selecione o combustível" /></SelectTrigger>
            <SelectContent>
              {GROUPS.map(([category, label]) => {
                const items = fuels.filter(f => f.category === category);
                return items.length > 0 && (
                  <SelectGroup key={category}>
                    <SelectLabel>{label}</SelectLabel>
                    {items.map(f => <SelectItem key={f.id} value={f.id}>{f.name} ({f.unit})</SelectItem>)}
                  </SelectGroup>
                );
              })}
            </SelectContent>
          </Select>
        </div>
        {fuel?.category !== "biomass" && (
          <div className="space-y-2">
            <Label htmlFor={`${categoryId}-factor`}>Fator próprio de CO₂ fóssil (kg/{fuel?.unit ?? "unidade"})</Label>
            <Input id={`${categoryId}-factor`} type="number" min="0" step="any" value={customFactor} onChange={e => setCustomFactor(e.target.value)}
              placeholder={reference ? `Padrão: ${factor(reference.fossil)}` : "Automático pelo combustível"} />
            <p className="text-xs text-muted-foreground">Opcional. Preencha apenas com fator documentado (ex.: laudo do fornecedor).</p>
          </div>
        )}
      </div>

      {fuel && reference && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-muted text-xs">
          <Calculator className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <div>
            <p>
              <strong>CO₂:</strong> {factor(co2Factor ?? reference.fossil)} kg/{fuel.unit}{" · "}
              <strong>CH₄:</strong> {factor(fuel.ch4_ef)} × GWP {gwp.CH4}{" · "}
              <strong>N₂O:</strong> {factor(fuel.n2o_ef)} × GWP {gwp.N2O}
              {reference.biogenic > 0 && <>{" · "}<strong>CO₂ biogênico:</strong> {factor(reference.biogenic)} kg/{fuel.unit}, fora dos totais</>}
            </p>
            <p className="mt-1 text-muted-foreground">
              {fuel.blend ? `Valores de ${latestYear}. O percentual de ${fuel.blend.renewableName} muda por ano e cada ano usa o seu. ` : ""}Fonte: {fuel.source}
            </p>
          </div>
        </div>
      )}
    </>
  );

  const yearFields = <YearFields idPrefix={categoryId} label={`Consumo por ano (${fuel?.unit ?? "unidade"}) *`} years={years} values={yearData} onChange={setYearData} preview={preview} />;

  return { fuel, fields, yearFields, build, reset, clearFuel: () => { setFuelId(""); setCustomFactor(""); } };
}

function blendLabel(fuel: Fuel, year: number) {
  if (!fuel.blend) return "";
  const { percent, estimated } = blendShare(fuel.blend, year);
  return `${percent.toLocaleString("pt-BR")}% ${fuel.blend.renewableName}${estimated ? " (estimado: confirme a regra do ano)" : ""}`;
}
