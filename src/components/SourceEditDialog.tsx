import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GHG_GASES, getCategoryLabel, type EmissionSource, type GHGGas } from "@/data/ghgData";
import { useReferenceData } from "@/hooks/useReferenceData";
import { toast } from "@/hooks/use-toast";
import { BIOGENIC_SUFFIX, biogenicPair } from "@/lib/biogenicPair";
import { gwpForGas, recalculateYears } from "@/lib/emissionMath";
import { editableScope2Source, pendingLocationYear } from "@/lib/scope2";
import { suggestedYearFactor, usesYearFactors } from "@/lib/yearFactors";
import { factorProblem, numberFrom, parseYearInputs, type YearText } from "@/lib/yearInputs";

const tonnes = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

export default function SourceEditDialog({ source: stored, sources, years, onUpdateSource, onClose }: {
  source: EmissionSource; sources: EmissionSource[]; years: number[];
  onUpdateSource: (source: EmissionSource) => Promise<boolean>; onClose: () => void;
}) {
  const refs = useReferenceData();
  // Fixados na abertura: salvar a fonte muda o nome, e uma nova tentativa ainda precisa achar o par.
  const [source] = useState(() => editableScope2Source(stored));
  const [pair] = useState(() => biogenicPair(sources, stored));
  const perYear = usesYearFactors(source);
  const direct = source.inputUnit === "tCO2e";
  const [name, setName] = useState(source.source);
  const [gas, setGas] = useState<GHGGas>(source.gas);
  const gwp = gwpForGas(source, gas, refs.gwp);
  const [factor, setFactor] = useState(String(source.emissionFactor));
  const [activity, setActivity] = useState<YearText>(() => Object.fromEntries(years.map(y => [y, source.years[y] ? String(source.years[y].activityData) : ""])));
  const [yearFactors, setYearFactors] = useState<YearText>(() => Object.fromEntries(years.map(y => [y, String(suggestedYearFactor(source, y, refs) ?? "")])));
  const [saving, setSaving] = useState(false);

  /** Resultado da edição para uma fonte; anos fora do inventário atual são preservados. */
  const rebuild = (target: EmissionSource, values: Record<number, number>, emissionFactor: number, factors?: Record<number, number>, newGwp?: number): EmissionSource["years"] => ({
    ...Object.fromEntries(Object.entries(target.years).filter(([year]) => !years.includes(Number(year)))),
    ...recalculateYears(target, { emissionFactor, activity: values, yearFactors: factors, gwp: newGwp }),
  });

  const preview = (year: number) => {
    const value = numberFrom(activity[year]);
    const own = numberFrom(yearFactors[year]);
    const general = numberFrom(factor);
    if (value === null || !(value >= 0) || (perYear ? own === null || !(own >= 0) : !direct && !(general !== null && general > 0))) return null;
    return recalculateYears(source, { emissionFactor: perYear || direct ? source.emissionFactor : general!, activity: { [year]: value }, yearFactors: perYear ? { [year]: own! } : undefined, gwp })[year];
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = parseYearInputs(activity, years);
    const filled = Object.keys(parsed.activity).map(Number);
    // Fator zero é legítimo na eletricidade (contrato renovável isolado); nas demais fontes é erro de digitação.
    const missingFactor = perYear ? filled.find(year => { const f = numberFrom(yearFactors[year]); return f === null || !Number.isFinite(f) || f < 0; }) : undefined;
    const problem = !name.trim() ? "Informe o nome da fonte."
      : parsed.error ?? (missingFactor !== undefined ? `Informe o fator de emissão de ${missingFactor}.` : !perYear && !direct ? factorProblem(factor) : null);
    if (problem) {
      toast({ title: "Confira a fonte", description: problem, variant: "destructive" });
      return;
    }
    const factors = perYear ? Object.fromEntries(filled.map(year => [year, numberFrom(yearFactors[year])!])) : undefined;
    const emissionFactor = perYear ? factors![Math.max(...filled)] : direct ? source.emissionFactor : numberFrom(factor)!;
    // Com fator por ano, o fator geral é só a referência do ano mais recente e não recalcula nada.
    const updated: EmissionSource = { ...source, source: name.trim(), gas, gwp, emissionFactor, years: rebuild(source, parsed.activity, perYear ? source.emissionFactor : emissionFactor, factors, gwp) };
    const pending = pendingLocationYear(updated.years);
    if (pending) {
      toast({ title: "Fator de localização pendente", description: `Inclua ${pending} nos anos do inventário e informe o fator da rede antes de salvar.`, variant: "destructive" });
      return;
    }

    setSaving(true);
    let saved = await onUpdateSource(updated);
    if (saved && pair) {
      const pairFactors = usesYearFactors(pair) ? Object.fromEntries(filled.map(year => [year, suggestedYearFactor(pair, year, refs) ?? pair.emissionFactor])) : undefined;
      saved = await onUpdateSource({ ...pair, source: name.trim() + BIOGENIC_SUFFIX, years: rebuild(pair, parsed.activity, pair.emissionFactor, pairFactors) });
      if (!saved) toast({ title: "CO₂ biogênico não atualizado", description: "A parte fóssil foi salva. Tente salvar de novo para igualar o consumo biogênico.", variant: "destructive" });
    }
    setSaving(false);
    if (!saved) return;
    toast({ title: "Fonte atualizada" });
    onClose();
  };

  return (
    <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">Editar fonte</DialogTitle>
          <DialogDescription>{getCategoryLabel(source.scope, source.categoryId)}. As emissões são recalculadas; um ano sem alteração mantém o valor registrado.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} noValidate>
          <fieldset disabled={saving} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="edit-name">Fonte</Label><Input id="edit-name" value={name} onChange={e => setName(e.target.value)} /></div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-gas">Gás</Label>
                <Select value={gas} onValueChange={value => setGas(value as GHGGas)}>
                  <SelectTrigger id="edit-gas"><SelectValue /></SelectTrigger>
                  <SelectContent>{GHG_GASES.map(option => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectContent>
                </Select>
                {gwp !== source.gwp && <p className="text-xs text-muted-foreground">O GWP passa de {source.gwp.toLocaleString("pt-BR")} para {gwp.toLocaleString("pt-BR")} e todos os anos são recalculados. Confira se o fator também corresponde ao novo gás.</p>}
              </div>
              {!perYear && !direct && (
                <div className="space-y-1.5">
                  <Label htmlFor="edit-factor">Fator de emissão ({source.emissionFactorUnit})</Label>
                  <Input id="edit-factor" type="number" min="0" step="any" value={factor} onChange={e => setFactor(e.target.value)} />
                  <p className="text-xs text-muted-foreground">Mudar o fator recalcula todos os anos. GWP aplicado: {gwp.toLocaleString("pt-BR")}.</p>
                </div>
              )}
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">Dados por ano</p>
              <p className="text-xs text-muted-foreground">Deixe em branco o ano sem dado; o lançamento daquele ano sai do inventário.{perYear ? " Nesta fonte o fator muda a cada ano." : ""}{pair ? " O CO₂ biogênico do mesmo consumo é atualizado junto." : ""}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {years.map(year => {
                  const result = preview(year);
                  return (
                    <div key={year} className="space-y-1.5 rounded-lg border p-3">
                      <p className="text-sm font-semibold">{year}</p>
                      <Label htmlFor={`edit-activity-${year}`} className="text-xs text-muted-foreground">Atividade ({source.inputUnit})</Label>
                      <Input id={`edit-activity-${year}`} type="number" min="0" step="any" value={activity[year]} onChange={e => setActivity(v => ({ ...v, [year]: e.target.value }))} />
                      {perYear && <>
                        <Label htmlFor={`edit-factor-${year}`} className="text-xs text-muted-foreground">Fator ({source.emissionFactorUnit})</Label>
                        <Input id={`edit-factor-${year}`} type="number" min="0" step="any" value={yearFactors[year]} onChange={e => setYearFactors(v => ({ ...v, [year]: e.target.value }))} />
                      </>}
                      {result && (
                        <p className="text-xs text-primary font-medium">
                          {tonnes(result.emission)} {source.isBiomass ? "t CO₂ biogênico" : "tCO₂e"}{source.scope === 2 && ` (localização) · mercado: ${result.marketEmission == null ? "não informado" : tonnes(result.marketEmission)}`}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              {source.scope === 2 && source.categoryId !== "energia_termica" && <p className="text-xs text-muted-foreground">O fator de mercado e sua evidência são editados na aba Escopo 2.</p>}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
              <Button type="submit">{saving ? "Salvando…" : "Salvar alterações"}</Button>
            </div>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
