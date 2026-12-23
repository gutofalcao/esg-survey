import { useState } from "react";
import { Wind } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SourceFormCard, SourceList, YearFields, sortedYears, type SourceFormProps } from "@/components/forms/SourceFormParts";
import { useReferenceData } from "@/hooks/useReferenceData";
import { toast } from "@/hooks/use-toast";
import { emissionTonnes, refrigerantGas } from "@/lib/emissionMath";
import { parseYearInputs, type YearText } from "@/lib/yearInputs";

const number = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

export default function FugitiveEmissionsForm({ sources, onAddSource, onRemoveSource, years }: SourceFormProps) {
  const formYears = sortedYears(years);
  const { refrigerants } = useReferenceData();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refrigerantId, setRefrigerantId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [yearData, setYearData] = useState<YearText>({});

  const selected = refrigerants.find(r => r.id === refrigerantId);
  const spec = { inputUnit: "kg", emissionFactor: 1, emissionFactorUnit: "kg/kg", gwp: selected?.gwp ?? 0 };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const { activity, error } = parseYearInputs(yearData, formYears);
    const problem = !name.trim() ? "Informe o equipamento." : !selected ? "Escolha o gás." : error;
    if (problem || !selected) {
      toast({ title: "Confira os dados", description: problem, variant: "destructive" });
      return;
    }
    setSaving(true);
    const saved = await onAddSource({
      id: crypto.randomUUID(), scope: 1, categoryId: "emissoes_fugitivas", source: name.trim(),
      description: [selected.name, description.trim()].filter(Boolean).join(" – "),
      gas: refrigerantGas(selected.name), ...spec, isBiomass: false, methodology: selected.source,
      years: Object.fromEntries(Object.entries(activity).map(([year, activityData]) => [year, { activityData, emission: emissionTonnes(activityData, spec) }])),
    });
    setSaving(false);
    if (!saved) return;
    toast({ title: "Fonte adicionada" });
    setRefrigerantId(""); setName(""); setDescription(""); setYearData({});
    setOpen(false);
  };

  const form = (
    <form onSubmit={handleSubmit} className="grid gap-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="fugitive-name">Equipamento *</Label>
        <Input id="fugitive-name" value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Ar Condicionado Central, Extintores..." />
      </div>
      <div className="space-y-2">
        <Label htmlFor="fugitive-gas">Gás / Refrigerante *</Label>
        <Select value={refrigerantId} onValueChange={setRefrigerantId}>
          <SelectTrigger id="fugitive-gas"><SelectValue placeholder="Selecione..." /></SelectTrigger>
          <SelectContent>{refrigerants.map(r => <SelectItem key={r.id} value={r.id}>{r.name} (GWP {number(r.gwp)})</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {selected && (
        <p className="p-3 rounded-lg bg-muted text-xs">
          <strong>GWP:</strong> {number(selected.gwp)} ({selected.source}) · Emissão = Recarga (kg) × {number(selected.gwp)} ÷ 1000
        </p>
      )}
      <YearFields idPrefix="fugitive" label="Recarga / vazamento por ano (kg) *" years={formYears} values={yearData} onChange={setYearData}
        preview={(_, value) => selected ? <>= {number(emissionTonnes(value, spec))} tCO₂e</> : null} />
      <div className="space-y-2">
        <Label htmlFor="fugitive-description">Descrição</Label>
        <Textarea id="fugitive-description" value={description} onChange={e => setDescription(e.target.value)} rows={2} placeholder="Detalhes..." />
      </div>
      <Button type="submit" className="w-full" disabled={saving}>{saving ? "Salvando…" : "Adicionar fonte"}</Button>
    </form>
  );

  return (
    <SourceFormCard wide={false} title="Emissões Fugitivas" subtitle="Gases refrigerantes (HFC, PFC), SF₆, extintores de incêndio" icon={Wind} iconColor="text-scope1" open={open} onOpenChange={setOpen} form={form}>
      <SourceList sources={sources.filter(s => s.scope === 1 && s.categoryId === "emissoes_fugitivas")} allSources={sources} years={formYears}
        empty="Nenhuma emissão fugitiva cadastrada." detail={s => `${s.description} · GWP ${number(s.gwp)}`} onRemoveSource={onRemoveSource} />
    </SourceFormCard>
  );
}
