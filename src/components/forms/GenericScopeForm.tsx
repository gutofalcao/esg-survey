import { useState } from "react";
import { Calculator, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SourceFormCard, SourceList, YearFields, sortedYears, type SourceFormProps } from "@/components/forms/SourceFormParts";
import { TRANSPORT_MODES, WASTE_TYPES } from "@/data/fuelDatabase";
import { GHG_GASES, INPUT_UNITS, type GHGGas } from "@/data/ghgData";
import { useReferenceData } from "@/hooks/useReferenceData";
import { toast } from "@/hooks/use-toast";
import { emissionTonnes, type FactorMass } from "@/lib/emissionMath";
import { factorProblem, numberFrom, parseYearInputs, type YearText } from "@/lib/yearInputs";

interface Props extends SourceFormProps {
  scope: 1 | 2 | 3;
  categoryId: string;
  title: string;
  description: string;
  icon: LucideIcon;
  iconColor?: string;
  showTransportHelper?: boolean;
  showWasteHelper?: boolean;
}

const number = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const BLANK = { name: "", description: "", gas: "CO2" as GHGGas, unit: "tCO2e", factor: "", mass: "kg" as FactorMass, methodology: "", transport: "", waste: "", biogenic: false };

export default function GenericScopeForm({
  sources, onAddSource, onRemoveSource, scope, categoryId, title, description, icon, iconColor = "text-scope3",
  showTransportHelper, showWasteHelper, years,
}: Props) {
  const formYears = sortedYears(years);
  const { getGwp } = useReferenceData();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [state, setState] = useState(BLANK);
  const [yearData, setYearData] = useState<YearText>({});
  const set = (update: Partial<typeof BLANK>) => setState(previous => ({ ...previous, ...update }));

  // Dado já em tCO₂e: o valor digitado é a própria emissão, sem gás, fator ou GWP a aplicar.
  const direct = state.unit === "tCO2e";
  const gwp = direct ? 1 : getGwp(state.gas);
  const factorUnit = direct ? "tCO2e/tCO2e" : `${state.mass}${state.gas === "CO2" ? "CO2e" : state.gas}/${state.unit}`;
  const spec = { inputUnit: state.unit, emissionFactor: direct ? 1 : numberFrom(state.factor) ?? 0, emissionFactorUnit: factorUnit, gwp };
  const id = (field: string) => `generic-${categoryId}-${field}`;

  const applyTransport = (transportId: string) => {
    const mode = TRANSPORT_MODES.find(m => m.id === transportId);
    if (mode) set({ transport: transportId, name: state.name || mode.name, gas: "CO2", unit: mode.unit, mass: "kg", factor: String(mode.ef), methodology: mode.source });
  };
  const applyWaste = (wasteId: string) => {
    const waste = WASTE_TYPES.find(w => w.id === wasteId);
    if (waste) set({ waste: wasteId, name: state.name || `${waste.name} – ${waste.treatment}`, gas: "CO2", unit: "t", mass: "t", factor: String(waste.ef), methodology: waste.source });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const { activity, error } = parseYearInputs(yearData, formYears);
    const problem = !state.name.trim() ? "Informe o nome da fonte." : (!direct && factorProblem(state.factor)) || error;
    if (problem) {
      toast({ title: "Confira os dados", description: problem, variant: "destructive" });
      return;
    }
    setSaving(true);
    const saved = await onAddSource({
      id: crypto.randomUUID(), scope, categoryId, source: state.name.trim(), description: state.description.trim(),
      gas: direct ? "CO2" : state.gas, ...spec, isBiomass: state.biogenic, methodology: state.methodology.trim() || "Informado pelo usuário",
      years: Object.fromEntries(Object.entries(activity).map(([year, activityData]) => [year, { activityData, emission: emissionTonnes(activityData, spec) }])),
    });
    setSaving(false);
    if (!saved) return;
    toast({ title: "Fonte adicionada" });
    setState(BLANK); setYearData({});
    setOpen(false);
  };

  const form = (
    <form onSubmit={handleSubmit} className="grid gap-4" noValidate>
      {showTransportHelper && (
        <div className="space-y-2">
          <Label htmlFor={id("transport")}>Modo de transporte (preenche o fator)</Label>
          <Select value={state.transport} onValueChange={applyTransport}>
            <SelectTrigger id={id("transport")}><SelectValue placeholder="Selecione para preencher automaticamente..." /></SelectTrigger>
            <SelectContent>{TRANSPORT_MODES.map(t => <SelectItem key={t.id} value={t.id}>{t.name} ({t.ef.toLocaleString("pt-BR", { maximumFractionDigits: 4 })} kgCO₂e/{t.unit === "passageiro_km" ? "passageiro-km" : t.unit})</SelectItem>)}</SelectContent>
          </Select>
        </div>
      )}
      {showWasteHelper && (
        <div className="space-y-2">
          <Label htmlFor={id("waste")}>Tipo de resíduo (preenche o fator)</Label>
          <Select value={state.waste} onValueChange={applyWaste}>
            <SelectTrigger id={id("waste")}><SelectValue placeholder="Selecione para preencher automaticamente..." /></SelectTrigger>
            <SelectContent>{WASTE_TYPES.map(w => <SelectItem key={w.id} value={w.id}>{w.name} – {w.treatment} ({number(w.ef)} tCO₂e/t)</SelectItem>)}</SelectContent>
          </Select>
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor={id("name")}>Nome da fonte *</Label>
        <Input id={id("name")} value={state.name} onChange={e => set({ name: e.target.value })} placeholder="Ex: Frete rodoviário, Viagens aéreas..." />
      </div>
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="space-y-2">
          <Label htmlFor={id("unit")}>Unidade do dado</Label>
          <Select value={state.unit} onValueChange={unit => set({ unit })}>
            <SelectTrigger id={id("unit")}><SelectValue /></SelectTrigger>
            <SelectContent>{INPUT_UNITS.map(u => <SelectItem key={u.id} value={u.id}>{u.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {!direct && (
          <>
            <div className="space-y-2">
              <Label htmlFor={id("gas")}>Gás do fator</Label>
              <Select value={state.gas} onValueChange={gas => set({ gas: gas as GHGGas })}>
                <SelectTrigger id={id("gas")}><SelectValue /></SelectTrigger>
                <SelectContent>{GHG_GASES.map(g => <SelectItem key={g} value={g}>{g === "CO2" ? "CO₂ ou CO₂e" : g}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor={id("factor")}>Fator de emissão *</Label>
              <Input id={id("factor")} type="number" min="0" step="any" value={state.factor} onChange={e => set({ factor: e.target.value })} />
              <Select value={state.mass} onValueChange={mass => set({ mass: mass as FactorMass })}>
                <SelectTrigger aria-label="Unidade de massa do fator"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="kg">em kg por unidade</SelectItem>
                  <SelectItem value="t">em t por unidade</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </>
        )}
      </div>
      <p className="flex items-center gap-2 p-3 rounded-lg bg-muted text-xs">
        <Calculator className="h-4 w-4 text-primary shrink-0" />
        {direct
          ? "O valor informado já é a emissão em tCO₂e e entra sem conversão. Registre em Metodologia de onde ele veio."
          : <span>Emissão (tCO₂e) = Dado × {state.factor || "FE"} {factorUnit} × GWP {number(gwp)}{state.mass === "kg" ? " ÷ 1000" : ""}</span>}
      </p>
      <YearFields idPrefix={id("year")} label={`Dado de atividade por ano (${INPUT_UNITS.find(u => u.id === state.unit)?.label ?? state.unit}) *`} years={formYears} values={yearData} onChange={setYearData}
        preview={(_, value) => <>= {number(emissionTonnes(value, spec))} tCO₂e</>} />
      <div className="flex items-start gap-2">
        <Checkbox id={id("biogenic")} className="mt-0.5" checked={state.biogenic} onCheckedChange={value => set({ biogenic: value === true })} />
        <Label htmlFor={id("biogenic")} className="text-sm font-normal leading-snug">É CO₂ biogênico (queima ou decomposição de biomassa): reportar separado, fora dos totais. CH₄ e N₂O de biomassa não devem ser marcados.</Label>
      </div>
      <div className="space-y-2">
        <Label htmlFor={id("description")}>Descrição</Label>
        <Textarea id={id("description")} value={state.description} onChange={e => set({ description: e.target.value })} rows={2} placeholder="Detalhes..." />
      </div>
      <div className="space-y-2">
        <Label htmlFor={id("methodology")}>Metodologia / fonte do fator</Label>
        <Input id={id("methodology")} value={state.methodology} onChange={e => set({ methodology: e.target.value })} placeholder="IPCC 2006, DEFRA, MCTI..." />
      </div>
      <Button type="submit" className="w-full" disabled={saving}>{saving ? "Salvando…" : "Adicionar fonte"}</Button>
    </form>
  );

  return (
    <SourceFormCard title={title} subtitle={description} icon={icon} iconColor={iconColor} open={open} onOpenChange={setOpen} form={form}>
      <SourceList sources={sources.filter(s => s.scope === scope && s.categoryId === categoryId)} allSources={sources} years={formYears}
        empty="Nenhuma fonte cadastrada nesta categoria." detail={s => s.description || s.methodology} onRemoveSource={onRemoveSource} />
    </SourceFormCard>
  );
}
