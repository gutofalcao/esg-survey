import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Trash2, Plus, Wind } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { type Refrigerant } from "@/data/fuelDatabase";
import { useReferenceData } from "@/hooks/useReferenceData";
import { EmissionSource, YEARS } from "@/data/ghgData";
import { useToast } from "@/hooks/use-toast";
import { emissionTonnes, refrigerantGas } from "@/lib/emissionMath";

interface Props {
  sources: EmissionSource[];
  onAddSource: (source: EmissionSource) => void;
  onRemoveSource: (id: string) => void;
  years?: number[];
}

export default function FugitiveEmissionsForm({ sources, onAddSource, onRemoveSource, years: yearsProp }: Props) {
  const formYears = (yearsProp && yearsProp.length > 0 ? yearsProp : YEARS).slice().sort((a, b) => a - b);
  const latestYear = formYears[formYears.length - 1];
  const { toast } = useToast();
  const { refrigerants: REFRIGERANTS } = useReferenceData();
  const [open, setOpen] = useState(false);
  const [refrigerantId, setRefrigerantId] = useState("");
  const [equipmentName, setEquipmentName] = useState("");
  const [description, setDescription] = useState("");
  const [yearData, setYearData] = useState<Record<number, string>>(Object.fromEntries(formYears.map(y => [y, ""])));

  const selected: Refrigerant | undefined = REFRIGERANTS.find(r => r.id === refrigerantId);

  const resetForm = () => {
    setRefrigerantId(""); setEquipmentName(""); setDescription("");
    setYearData(Object.fromEntries(formYears.map(y => [y, ""])));
  };

  const handleSubmit = () => {
    if (!equipmentName.trim() || !refrigerantId) {
      toast({ title: "Campos obrigatórios", description: "Preencha equipamento e gás.", variant: "destructive" });
      return;
    }
    const ref = selected!;
    const years: EmissionSource["years"] = {};
    const spec = { inputUnit: "kg", emissionFactor: 1, emissionFactorUnit: "kg/kg", gwp: ref.gwp };
    for (const y of formYears) {
      const ad = parseFloat(yearData[y] || "0") || 0;
      years[y] = { activityData: ad, emission: emissionTonnes(ad, spec) };
    }

    onAddSource({
      id: crypto.randomUUID(), scope: 1, categoryId: "emissoes_fugitivas",
      source: equipmentName.trim(),
      description: `${ref.name}${description ? " – " + description.trim() : ""}`,
      gas: refrigerantGas(ref.name), ...spec, years, isBiomass: false,
      methodology: ref.source,
    });
    toast({ title: "Fonte adicionada" });
    resetForm(); setOpen(false);
  };

  const filtered = sources.filter(s => s.scope === 1 && s.categoryId === "emissoes_fugitivas");

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="font-display flex items-center gap-2 text-base">
            <Wind className="h-5 w-5 text-scope1" /> Emissões Fugitivas
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-1">Gases refrigerantes (HFC, PFC), SF₆, extintores de incêndio</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button size="sm" className="gap-1"><Plus className="h-4 w-4" /> Adicionar</Button></DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle className="font-display">Emissões Fugitivas</DialogTitle></DialogHeader>
            <div className="grid gap-4">
              <div className="space-y-2">
                <Label>Equipamento *</Label>
                <Input value={equipmentName} onChange={e => setEquipmentName(e.target.value)} placeholder="Ex: Ar Condicionado Central, Extintores..." />
              </div>
              <div className="space-y-2">
                <Label>Gás / Refrigerante *</Label>
                <Select value={refrigerantId} onValueChange={setRefrigerantId}>
                  <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                  <SelectContent>
                    {REFRIGERANTS.map(r => <SelectItem key={r.id} value={r.id}>{r.name} (GWP: {r.gwp.toLocaleString()})</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {selected && (
                <div className="p-3 rounded-lg bg-muted text-xs">
                  <strong>GWP (AR5):</strong> {selected.gwp.toLocaleString()} · Emissão = Recarga (kg) × {selected.gwp.toLocaleString()} ÷ 1000
                </div>
              )}
              <div className="space-y-2">
                <Label>Descrição</Label>
                <Textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} placeholder="Detalhes..." />
              </div>
              <div className="space-y-2">
                <Label>Recarga / Vazamento por Ano (kg)</Label>
                <div className="grid grid-cols-3 gap-3">
                  {formYears.map(y => (
                    <div key={y} className="space-y-1">
                      <Label className="text-xs text-muted-foreground">{y}</Label>
                      <Input type="number" step="any" value={yearData[y] || ""} onChange={e => setYearData(p => ({ ...p, [y]: e.target.value }))} placeholder="0" />
                      {selected && yearData[y] && parseFloat(yearData[y]) > 0 && (
                        <p className="text-xs text-primary font-medium">= {((parseFloat(yearData[y]) * selected.gwp) / 1000).toFixed(2)} tCO₂e</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <Button onClick={handleSubmit} className="w-full">Adicionar Fonte</Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Nenhuma emissão fugitiva cadastrada.</p>
        ) : (
          <div className="space-y-2">
            {filtered.map(s => (
              <div key={s.id} className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors">
                <div>
                  <p className="text-sm font-medium">{s.source}</p>
                  <p className="text-xs text-muted-foreground">{s.description} · GWP: {s.gwp.toLocaleString()}</p>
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
