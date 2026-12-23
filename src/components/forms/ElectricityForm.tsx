import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Zap, Info, Pencil } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useReferenceData } from "@/hooks/useReferenceData";
import type { EmissionSource } from "@/data/ghgData";
import ConfirmDelete from "@/components/ConfirmDelete";
import { sortedYears, type SourceFormProps } from "@/components/forms/SourceFormParts";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useToast } from "@/hooks/use-toast";
import { editableScope2Source, pendingLocationYear, scope2SourceYear, scope2YearEntry } from "@/lib/scope2";
import { suggestedYearFactor } from "@/lib/yearFactors";

interface Props extends SourceFormProps {
  onUpdateSource?: (source: EmissionSource) => Promise<boolean>;
}

const blankYears = (years: number[]) => Object.fromEntries(years.map(year => [year, ""]));
const optionalFactor = (value: string) => value.trim() === "" ? null : Number(value);

export default function ElectricityForm({ sources, onAddSource, onUpdateSource, onRemoveSource, years: yearsProp }: Props) {
  const formYears = sortedYears(yearsProp);
  const { canWrite } = useOrganization();
  const latestYear = formYears[formYears.length - 1];
  const { toast } = useToast();
  const { sinFactors, fuels, gwp } = useReferenceData();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingSource, setEditingSource] = useState<EmissionSource | null>(null);
  const [facilityName, setFacilityName] = useState("");
  const [description, setDescription] = useState("");
  const [marketInstrument, setMarketInstrument] = useState("");
  const [yearData, setYearData] = useState<Record<number, string>>(blankYears(formYears));
  const [locationFactors, setLocationFactors] = useState<Record<number, string>>(blankYears(formYears));
  const [marketFactors, setMarketFactors] = useState<Record<number, string>>(blankYears(formYears));

  const openCreate = () => {
    setEditingSource(null);
    setFacilityName(""); setDescription(""); setMarketInstrument("");
    setYearData(blankYears(formYears));
    setLocationFactors(Object.fromEntries(formYears.map(year => [year, typeof sinFactors[year] === "number" ? String(sinFactors[year]) : ""])));
    setMarketFactors(blankYears(formYears));
  };

  const openEdit = (stored: EmissionSource) => {
    const source = editableScope2Source(stored);
    setEditingSource(source);
    setFacilityName(source.source); setDescription(source.description);
    setMarketInstrument(source.years[latestYear]?.marketInstrument ?? Object.values(source.years).find(year => year.marketInstrument)?.marketInstrument ?? "");
    setYearData(Object.fromEntries(formYears.map(year => [year, String(source.years[year]?.activityData ?? "")])));
    setLocationFactors(Object.fromEntries(formYears.map(year => [year, String(suggestedYearFactor(source, year, { sinFactors, fuels, gwp }) ?? "")])));
    setMarketFactors(Object.fromEntries(formYears.map(year => [year, String(source.years[year]?.marketEmissionFactor ?? "")])));
    setOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!facilityName.trim()) {
      toast({ title: "Campos obrigatórios", description: "Preencha o nome da unidade.", variant: "destructive" });
      return;
    }
    const filledYears = formYears.filter(year => yearData[year]?.trim());
    if (!filledYears.length) {
      toast({ title: "Consumo não informado", description: "Preencha o consumo de pelo menos um ano.", variant: "destructive" });
      return;
    }
    const invalidActivity = formYears.some(year => yearData[year]?.trim() && (!Number.isFinite(Number(yearData[year])) || Number(yearData[year]) < 0));
    if (invalidActivity) {
      toast({ title: "Consumo inválido", description: "Informe consumos iguais ou maiores que zero.", variant: "destructive" });
      return;
    }
    const missingLocation = filledYears.filter(year => {
      const value = optionalFactor(locationFactors[year] ?? "");
      return value === null || !Number.isFinite(value) || value < 0;
    });
    if (missingLocation.length) {
      toast({ title: "Fator de localização não informado", description: `Informe o fator do SIN ou outro fator de localização para ${missingLocation.join(", ")}.`, variant: "destructive" });
      return;
    }
    const invalidMarket = formYears.some(year => {
      const value = optionalFactor(marketFactors[year] ?? "");
      return value !== null && (!Number.isFinite(value) || value < 0);
    });
    if (invalidMarket) {
      toast({ title: "Fator de mercado inválido", description: "Use fatores iguais ou maiores que zero, ou deixe o campo em branco.", variant: "destructive" });
      return;
    }
    const hasMarket = filledYears.some(year => optionalFactor(marketFactors[year] ?? "") !== null);
    if (hasMarket && !marketInstrument.trim()) {
      toast({ title: "Evidência de mercado obrigatória", description: "Identifique o contrato, fornecedor ou certificado que sustenta o fator de mercado.", variant: "destructive" });
      return;
    }

    const sourceFactor = Number(locationFactors[filledYears[filledYears.length - 1]]);
    // Anos fora do inventário atual são preservados; ano em branco deixa de ter lançamento.
    const years: EmissionSource["years"] = Object.fromEntries(Object.entries(editingSource?.years ?? {}).filter(([year]) => !formYears.includes(Number(year))));
    const pending = pendingLocationYear(years);
    if (pending) {
      toast({ title: "Fator de localização pendente", description: `Inclua ${pending} nos anos do inventário e informe o fator da rede antes de salvar.`, variant: "destructive" });
      return;
    }
    for (const year of filledYears) {
      years[year] = scope2YearEntry(Number(yearData[year]), Number(locationFactors[year]), optionalFactor(marketFactors[year] ?? ""), marketInstrument);
    }

    const source: EmissionSource = {
      id: editingSource?.id ?? crypto.randomUUID(), scope: 2,
      categoryId: hasMarket ? "eletricidade_mercado_livre" : "eletricidade_grid",
      source: facilityName.trim(), description: description.trim(),
      gas: "CO2", inputUnit: "MWh", emissionFactor: sourceFactor,
      emissionFactorUnit: "tCO2/MWh", gwp: 1, years, isBiomass: false,
      methodology: hasMarket
        ? "Localização: fator SIN/MCTI ou fator informado. Mercado: contrato, fornecedor ou certificado identificado no lançamento."
        : "Localização: fator SIN/MCTI ou fator informado. Mercado não informado.",
      monitoringFrequency: editingSource?.monitoringFrequency, updatedAt: editingSource?.updatedAt,
    };
    setSaving(true);
    const saved = editingSource ? await onUpdateSource?.(source) : await onAddSource(source);
    setSaving(false);
    if (!saved) return;
    toast({ title: editingSource ? "Fonte de eletricidade atualizada" : "Fonte adicionada" });
    setOpen(false); setEditingSource(null);
  };

  const filtered = sources.filter(source => source.scope === 2 && source.categoryId !== "energia_termica" && !source.isBiomass);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle className="font-display flex items-center gap-2 text-base"><Zap className="h-5 w-5 text-scope2" /> Energia Elétrica (Escopo 2)</CardTitle>
          <p className="text-xs text-muted-foreground mt-1">Um consumo anual, com resultados separados por localização e mercado</p>
        </div>
        {canWrite && <Dialog open={open} onOpenChange={value => { setOpen(value); if (!value) setEditingSource(null); }}>
          <DialogTrigger asChild><Button size="sm" className="gap-1" onClick={openCreate}><Plus className="h-4 w-4" /> Adicionar</Button></DialogTrigger>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle className="font-display">{editingSource ? "Editar energia elétrica" : "Energia Elétrica"}</DialogTitle><DialogDescription>Consumo anual em MWh, com os fatores de localização e de mercado.</DialogDescription></DialogHeader>
            <form onSubmit={handleSubmit} className="grid gap-4" noValidate>
              <div className="space-y-2"><Label htmlFor="electricity-facility">Unidade / Instalação *</Label><Input id="electricity-facility" value={facilityName} onChange={event => setFacilityName(event.target.value)} placeholder="Ex: Unidade Matriz, Filial SP..." /></div>
              <div className="flex items-start gap-2 p-3 rounded-lg bg-muted text-xs"><Info className="h-4 w-4 text-primary shrink-0 mt-0.5" /><div>
                <p><strong>Localização:</strong> o formulário sugere o fator anual do SIN/MCTI, que pode ser substituído por um fator documentado.</p>
                <p className="mt-1"><strong>Mercado:</strong> informe o fator do fornecedor, contrato ou certificado. Deixe em branco quando não houver dado; não usamos o fator de localização como substituto.</p>
              </div></div>
              <div className="space-y-2"><Label htmlFor="electricity-description">Descrição</Label><Textarea id="electricity-description" value={description} onChange={event => setDescription(event.target.value)} rows={2} placeholder="Detalhes do consumo..." /></div>
              <div className="space-y-2"><Label htmlFor="market-instrument">Contrato, fornecedor ou certificado de mercado</Label><Input id="market-instrument" value={marketInstrument} onChange={event => setMarketInstrument(event.target.value)} placeholder="Ex.: Contrato nº, fornecedor e I-REC correspondente" /><p className="text-xs text-muted-foreground">Obrigatório quando ao menos um fator de mercado for informado. Confirme a vigência e os critérios de qualidade da evidência.</p></div>

              <div className="space-y-3">
                <Label>Consumo e fatores por ano</Label>
                <div className="space-y-3">{formYears.map(year => {
                  const activity = Number(yearData[year] || 0);
                  const location = optionalFactor(locationFactors[year] ?? "");
                  const market = optionalFactor(marketFactors[year] ?? "");
                  const preview = location !== null && Number.isFinite(location) && location >= 0
                    ? scope2YearEntry(activity, location, market !== null && Number.isFinite(market) && market >= 0 ? market : null, marketInstrument)
                    : null;
                  return <fieldset key={year} className="rounded-lg border p-3"><legend className="px-1 text-sm font-semibold">{year}</legend><div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1"><Label htmlFor={`consumption-${year}`} className="text-xs">Consumo (MWh)</Label><Input id={`consumption-${year}`} type="number" min="0" step="any" value={yearData[year] ?? ""} onChange={event => setYearData(previous => ({ ...previous, [year]: event.target.value }))} placeholder="Sem dado" /></div>
                    <div className="space-y-1"><Label htmlFor={`location-factor-${year}`} className="text-xs">FE localização (tCO₂/MWh)</Label><Input id={`location-factor-${year}`} type="number" min="0" step="any" value={locationFactors[year] ?? ""} onChange={event => setLocationFactors(previous => ({ ...previous, [year]: event.target.value }))} placeholder={typeof sinFactors[year] === "number" ? `SIN: ${sinFactors[year]}` : "SIN do ano não publicado"} /></div>
                    <div className="space-y-1"><Label htmlFor={`market-factor-${year}`} className="text-xs">FE mercado (tCO₂/MWh)</Label><Input id={`market-factor-${year}`} type="number" min="0" step="any" value={marketFactors[year] ?? ""} onChange={event => setMarketFactors(previous => ({ ...previous, [year]: event.target.value }))} placeholder="Não informado" /></div>
                  </div>{preview && activity > 0 && <div className="mt-3 grid gap-1 text-xs sm:grid-cols-2"><p className="text-scope2">Localização: <strong>{preview.emission.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} tCO₂e</strong></p><p className="text-primary">Mercado: <strong>{preview.marketEmission === undefined ? "Não informado" : `${preview.marketEmission.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} tCO₂e`}</strong></p></div>}</fieldset>;
                })}</div>
              </div>
              <Button type="submit" className="w-full" disabled={saving}>{saving ? "Salvando…" : editingSource ? "Salvar alterações" : "Adicionar fonte"}</Button>
            </form>
          </DialogContent>
        </Dialog>}
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? <p className="text-sm text-muted-foreground text-center py-4">Nenhuma fonte de energia cadastrada.</p> : <div className="space-y-2">{filtered.map(source => {
          const result = scope2SourceYear(source, latestYear);
          return <div key={source.id} className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border hover:bg-muted/50 transition-colors"><div className="min-w-0"><p className="text-sm font-medium">{source.source}</p><p className="text-xs text-muted-foreground">{source.description || source.methodology}</p></div><div className="flex items-center gap-3">
            <div className="grid grid-cols-2 gap-3 text-right text-xs"><div><p className="text-muted-foreground">Localização</p><p className="font-semibold tabular-nums">{result.locationEmission.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} tCO₂e</p></div><div><p className="text-muted-foreground">Mercado</p><p className="font-semibold tabular-nums">{result.marketEmission === null ? "Não informado" : `${result.marketEmission.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} tCO₂e`}</p></div></div>
            <span className="text-xs text-muted-foreground">{latestYear}</span>
            {canWrite && onUpdateSource && <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(source)} aria-label={`Editar ${source.source}`}><Pencil className="h-4 w-4" /></Button>}
            {canWrite && <ConfirmDelete name={source.source} onConfirm={() => onRemoveSource(source.id)} />}
          </div></div>;
        })}</div>}
      </CardContent>
    </Card>
  );
}
