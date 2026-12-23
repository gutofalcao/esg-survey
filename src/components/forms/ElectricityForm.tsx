import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Trash2, Plus, Zap, Info } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useReferenceData } from "@/hooks/useReferenceData";
import { EmissionSource, YEARS } from "@/data/ghgData";
import { useToast } from "@/hooks/use-toast";
import { emissionTonnes } from "@/lib/emissionMath";

interface Props {
  sources: EmissionSource[];
  onAddSource: (source: EmissionSource) => void;
  onRemoveSource: (id: string) => void;
  years?: number[];
}

export default function ElectricityForm({ sources, onAddSource, onRemoveSource, years: yearsProp }: Props) {
  const formYears = (yearsProp && yearsProp.length > 0 ? yearsProp : YEARS).slice().sort((a, b) => a - b);
  const latestYear = formYears[formYears.length - 1];

  const { toast } = useToast();
  const { sinFactors } = useReferenceData();
  const [open, setOpen] = useState(false);
  const [approach, setApproach] = useState<"grid" | "mercado_livre">("grid");
  const [facilityName, setFacilityName] = useState("");
  const [description, setDescription] = useState("");
  const [customEF, setCustomEF] = useState("");
  const [yearData, setYearData] = useState<Record<number, string>>(Object.fromEntries(formYears.map(y => [y, ""])));

  // Fator informado vale para todos os anos; sem ele, usa-se o fator do SIN do ano, quando publicado
  const getEF = (year: number): number | null => {
    if (customEF !== "" && Number.isFinite(parseFloat(customEF))) return parseFloat(customEF);
    if (approach === "grid" && typeof sinFactors[year] === "number") return sinFactors[year];
    return null;
  };

  const resetForm = () => {
    setApproach("grid"); setFacilityName(""); setDescription(""); setCustomEF("");
    setYearData(Object.fromEntries(formYears.map(y => [y, ""])));
  };

  const handleSubmit = () => {
    if (!facilityName.trim()) {
      toast({ title: "Campos obrigatórios", description: "Preencha o nome da unidade.", variant: "destructive" });
      return;
    }
    const missing = formYears.filter(y => (parseFloat(yearData[y] || "0") || 0) > 0 && getEF(y) === null);
    if (missing.length) {
      toast({
        title: "Fator de emissão não informado",
        description: approach === "grid"
          ? `Não há fator do SIN cadastrado para ${missing.join(", ")}. Informe o fator de emissão para lançar esses anos.`
          : "Informe o fator de emissão do contrato ou certificado (zero para energia 100% renovável com I-REC).",
        variant: "destructive",
      });
      return;
    }
    const sourceFactor = [...formYears].reverse().map(getEF).find(f => f !== null) ?? 0;
    const years: EmissionSource["years"] = {};
    for (const y of formYears) {
      const ad = parseFloat(yearData[y] || "0") || 0;
      const emissionFactor = getEF(y) ?? sourceFactor;
      // O fator de cada ano fica gravado com o lançamento, para que edições futuras não troquem o fator de anos anteriores
      years[y] = { activityData: ad, emission: emissionTonnes(ad, { inputUnit: "MWh", emissionFactor, emissionFactorUnit: "tCO2/MWh", gwp: 1 }), emissionFactor };
    }

    onAddSource({
      id: crypto.randomUUID(), scope: 2,
      categoryId: approach === "grid" ? "eletricidade_grid" : "eletricidade_mercado_livre",
      source: facilityName.trim(),
      description: `${approach === "grid" ? "SIN/Grid" : "Mercado Livre"}${description ? " – " + description.trim() : ""}`,
      gas: "CO2", inputUnit: "MWh", emissionFactor: sourceFactor,
      emissionFactorUnit: "tCO2/MWh", gwp: 1, years, isBiomass: false,
      methodology: approach === "grid" ? "MCTI - Fator Médio SIN" : "Certificado de Energia Renovável / Contrato",
    });
    toast({ title: "Fonte adicionada" });
    resetForm(); setOpen(false);
  };

  const filtered = sources.filter(s => s.scope === 2);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="font-display flex items-center gap-2 text-base">
            <Zap className="h-5 w-5 text-scope2" /> Energia Elétrica (Escopo 2)
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-1">Consumo de eletricidade — abordagem por localização e mercado</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button size="sm" className="gap-1"><Plus className="h-4 w-4" /> Adicionar</Button></DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle className="font-display">Energia Elétrica</DialogTitle></DialogHeader>
            <div className="grid gap-4">
              <div className="space-y-2">
                <Label>Unidade / Instalação *</Label>
                <Input value={facilityName} onChange={e => setFacilityName(e.target.value)} placeholder="Ex: Unidade Matriz, Filial SP..." />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Abordagem</Label>
                  <Select value={approach} onValueChange={v => setApproach(v as "grid" | "mercado_livre")}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="grid">Localização (Grid/SIN)</SelectItem>
                      <SelectItem value="mercado_livre">Mercado Livre (Escolha)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Fator de Emissão (tCO₂/MWh)</Label>
                  <Input type="number" step="any" value={customEF} onChange={e => setCustomEF(e.target.value)} placeholder={approach === "grid" ? "Automático SIN" : "Informe o FE"} />
                </div>
              </div>

              <div className="flex items-start gap-2 p-3 rounded-lg bg-muted text-xs">
                <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <p><strong>Fatores SIN (MCTI):</strong></p>
                  <div className="flex gap-3 mt-1 flex-wrap">
                    {formYears.map(y => (
                      <span key={y}>{y}: <strong>{sinFactors[y] || "N/D"}</strong> tCO₂/MWh</span>
                    ))}
                  </div>
                  {approach === "mercado_livre" && (
                    <p className="mt-1 text-muted-foreground">Para mercado livre, informe o FE do contrato/certificado. Se a fonte for 100% renovável com I-REC, o FE pode ser zero.</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Descrição</Label>
                <Textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} placeholder="Detalhes do consumo..." />
              </div>

              <div className="space-y-2">
                <Label>Consumo de Eletricidade por Ano (MWh)</Label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {formYears.map(y => {
                    const ef = getEF(y);
                    return (
                      <div key={y} className="space-y-1">
                        <Label className="text-xs text-muted-foreground">{y} (FE: {ef === null ? "informe o fator" : ef.toFixed(4)})</Label>
                        <Input type="number" step="any" value={yearData[y] || ""} onChange={e => setYearData(p => ({ ...p, [y]: e.target.value }))} placeholder="0" />
                        {yearData[y] && parseFloat(yearData[y]) > 0 && ef !== null && (
                          <p className="text-xs text-primary font-medium">= {(parseFloat(yearData[y]) * ef).toFixed(2)} tCO₂e</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <Button onClick={handleSubmit} className="w-full">Adicionar Fonte</Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Nenhuma fonte de energia cadastrada.</p>
        ) : (
          <div className="space-y-2">
            {filtered.map(s => (
              <div key={s.id} className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors">
                <div>
                  <p className="text-sm font-medium">{s.source}</p>
                  <p className="text-xs text-muted-foreground">{s.description} · {s.emissionFactor.toFixed(4)} tCO₂/MWh</p>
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
