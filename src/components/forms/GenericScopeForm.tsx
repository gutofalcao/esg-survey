import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Trash2, Plus, Calculator } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { TRANSPORT_MODES, WASTE_TYPES } from "@/data/fuelDatabase";
import { EmissionSource, YEARS, GHG_GASES, INPUT_UNITS, type GHGGas } from "@/data/ghgData";
import { emissionTonnes, type FactorMass } from "@/lib/emissionMath";
import { useReferenceData } from "@/hooks/useReferenceData";
import { useToast } from "@/hooks/use-toast";
import { type LucideIcon } from "lucide-react";

interface Props {
  sources: EmissionSource[];
  onAddSource: (source: EmissionSource) => void;
  onRemoveSource: (id: string) => void;
  scope: 1 | 2 | 3;
  categoryId: string;
  title: string;
  description: string;
  icon: LucideIcon;
  iconColor?: string;
  showTransportHelper?: boolean;
  showWasteHelper?: boolean;
  years?: number[];
}

export default function GenericScopeForm({
  sources, onAddSource, onRemoveSource,
  scope, categoryId, title, description: desc, icon: Icon, iconColor = "text-scope3",
  showTransportHelper, showWasteHelper,
  years: yearsProp,
}: Props) {
  const formYears = (yearsProp && yearsProp.length > 0 ? yearsProp : YEARS).slice().sort((a, b) => a - b);
  const latestYear = formYears[formYears.length - 1];
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [sourceName, setSourceName] = useState("");
  const [sourceDesc, setSourceDesc] = useState("");
  const [gas, setGas] = useState<GHGGas>("CO2");
  const [inputUnit, setInputUnit] = useState("tCO2e");
  const [emissionFactor, setEmissionFactor] = useState("1");
  const [mass, setMass] = useState<FactorMass>("kg");
  const [methodology, setMethodology] = useState("");
  const [yearData, setYearData] = useState<Record<number, string>>(Object.fromEntries(formYears.map(y => [y, ""])));

  // Transport/waste helpers
  const [selectedTransport, setSelectedTransport] = useState("");
  const [selectedWaste, setSelectedWaste] = useState("");

  const { getGwp } = useReferenceData();
  const gwp = getGwp(gas);
  const ef = parseFloat(emissionFactor) || 0;
  // Fator em massa do próprio gás quando há GWP a aplicar; em CO₂e quando o gás é CO₂
  const factorUnit = `${mass}${gwp === 1 ? "CO2e" : gas}/${inputUnit}`;
  const spec = { inputUnit, emissionFactor: ef, emissionFactorUnit: factorUnit, gwp };

  const resetForm = () => {
    setSourceName(""); setSourceDesc(""); setGas("CO2"); setInputUnit("tCO2e");
    setEmissionFactor("1"); setMass("kg"); setMethodology(""); setSelectedTransport(""); setSelectedWaste("");
    setYearData(Object.fromEntries(formYears.map(y => [y, ""])));
  };

  const applyTransport = (id: string) => {
    const t = TRANSPORT_MODES.find(m => m.id === id);
    if (!t) return;
    setSelectedTransport(id);
    setSourceName(prev => prev || t.name);
    setInputUnit(t.unit);
    setMass("kg");
    setEmissionFactor(String(t.ef));
    setMethodology(t.source);
  };

  const applyWaste = (id: string) => {
    const w = WASTE_TYPES.find(t => t.id === id);
    if (!w) return;
    setSelectedWaste(id);
    setSourceName(prev => prev || `${w.name} – ${w.treatment}`);
    setInputUnit("t");
    setMass("t");
    setEmissionFactor(String(w.ef));
    setMethodology(w.source);
  };

  const handleSubmit = () => {
    if (!sourceName.trim()) {
      toast({ title: "Campos obrigatórios", description: "Preencha o nome da fonte.", variant: "destructive" });
      return;
    }
    const years: EmissionSource["years"] = {};
    for (const y of formYears) {
      const ad = parseFloat(yearData[y] || "0") || 0;
      years[y] = { activityData: ad, emission: emissionTonnes(ad, spec) };
    }
    onAddSource({
      id: crypto.randomUUID(), scope, categoryId, source: sourceName.trim(),
      description: sourceDesc.trim(), gas, inputUnit, emissionFactor: ef,
      emissionFactorUnit: factorUnit, gwp, years, isBiomass: false,
      methodology: methodology || "Informado pelo usuário",
    });
    toast({ title: "Fonte adicionada" });
    resetForm(); setOpen(false);
  };

  const filtered = sources.filter(s => s.scope === scope && s.categoryId === categoryId);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="font-display flex items-center gap-2 text-base">
            <Icon className={`h-5 w-5 ${iconColor}`} /> {title}
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-1">{desc}</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button size="sm" className="gap-1"><Plus className="h-4 w-4" /> Adicionar</Button></DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle className="font-display">{title}</DialogTitle></DialogHeader>
            <div className="grid gap-4">
              {showTransportHelper && (
                <div className="space-y-2">
                  <Label>Modo de Transporte (auxiliar)</Label>
                  <Select value={selectedTransport} onValueChange={applyTransport}>
                    <SelectTrigger><SelectValue placeholder="Selecione para preencher automaticamente..." /></SelectTrigger>
                    <SelectContent>
                      {TRANSPORT_MODES.map(t => <SelectItem key={t.id} value={t.id}>{t.name} ({t.ef} kgCO₂e/{t.unit === "passageiro_km" ? "passageiro-km" : t.unit})</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {showWasteHelper && (
                <div className="space-y-2">
                  <Label>Tipo de Resíduo (auxiliar)</Label>
                  <Select value={selectedWaste} onValueChange={applyWaste}>
                    <SelectTrigger><SelectValue placeholder="Selecione para preencher automaticamente..." /></SelectTrigger>
                    <SelectContent>
                      {WASTE_TYPES.map(w => <SelectItem key={w.id} value={w.id}>{w.name} – {w.treatment} ({w.ef} tCO₂e/t)</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <Label>Nome da Fonte *</Label>
                <Input value={sourceName} onChange={e => setSourceName(e.target.value)} placeholder="Ex: Frete rodoviário, Viagens aéreas..." />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-2">
                  <Label>Gás GEE</Label>
                  <Select value={gas} onValueChange={v => setGas(v as GHGGas)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{GHG_GASES.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Unidade</Label>
                  <Select value={inputUnit} onValueChange={setInputUnit}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{INPUT_UNITS.map(u => <SelectItem key={u.id} value={u.id}>{u.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Fator de Emissão</Label>
                  <Input type="number" step="any" value={emissionFactor} onChange={e => setEmissionFactor(e.target.value)} disabled={inputUnit === "tCO2e"} />
                  {inputUnit !== "tCO2e" && (
                    <Select value={mass} onValueChange={v => setMass(v as FactorMass)}>
                      <SelectTrigger aria-label="Unidade de massa do fator"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="kg">em kg por unidade</SelectItem>
                        <SelectItem value="t">em t por unidade</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </div>

              {inputUnit !== "tCO2e" && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-muted text-xs">
                  <Calculator className="h-4 w-4 text-primary shrink-0" />
                  <span>Emissão (tCO₂e) = Dado × {emissionFactor || "FE"} {factorUnit} × GWP {gwp}{mass === "kg" ? " ÷ 1000" : ""}</span>
                </div>
              )}

              <div className="space-y-2">
                <Label>Descrição</Label>
                <Textarea value={sourceDesc} onChange={e => setSourceDesc(e.target.value)} rows={2} placeholder="Detalhes..." />
              </div>

              <div className="space-y-2">
                <Label>Dados de Atividade por Ano ({inputUnit})</Label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {formYears.map(y => {
                    const ad = parseFloat(yearData[y] || "0");
                    const em = emissionTonnes(ad, spec);
                    return (
                      <div key={y} className="space-y-1">
                        <Label className="text-xs text-muted-foreground">{y}</Label>
                        <Input type="number" step="any" value={yearData[y] || ""} onChange={e => setYearData(p => ({ ...p, [y]: e.target.value }))} placeholder="0" />
                        {yearData[y] && ad > 0 && <p className="text-xs text-primary font-medium">= {em.toFixed(2)} tCO₂e</p>}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Metodologia</Label>
                <Input value={methodology} onChange={e => setMethodology(e.target.value)} placeholder="IPCC 2006, DEFRA, MCTI..." />
              </div>

              <Button onClick={handleSubmit} className="w-full">Adicionar Fonte</Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Nenhuma fonte cadastrada nesta categoria.</p>
        ) : (
          <div className="space-y-2">
            {filtered.map(s => (
              <div key={s.id} className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors">
                <div>
                  <p className="text-sm font-medium">{s.source}</p>
                  <p className="text-xs text-muted-foreground">{s.description || s.methodology}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular-nums">{(s.years[latestYear]?.emission || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} tCO₂e</p>
                    <p className="text-xs text-muted-foreground">{latestYear}</p>
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => onRemoveSource(s.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
