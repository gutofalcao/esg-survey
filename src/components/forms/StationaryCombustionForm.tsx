import { useState } from "react";
import { Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SourceFormCard, SourceList, sortedYears, type SourceFormProps } from "@/components/forms/SourceFormParts";
import { useCombustionFields } from "@/components/forms/useCombustionFields";
import { toast } from "@/hooks/use-toast";

export default function StationaryCombustionForm({ sources, onAddSource, onRemoveSource, years }: SourceFormProps) {
  const formYears = sortedYears(years);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [methodology, setMethodology] = useState("");
  const combustion = useCombustionFields("combustao_estacionaria", formYears);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const { sources: created, error } = combustion.build({ name: name.trim(), description: description.trim(), methodology });
    if (!name.trim() || error) {
      toast({ title: "Confira os dados", description: name.trim() ? error : "Informe o equipamento.", variant: "destructive" });
      return;
    }
    setSaving(true);
    const saved = await onAddSource(created);
    setSaving(false);
    if (!saved) return;
    toast({
      title: "Fonte adicionada",
      description: created.some(s => s.isBiomass) ? "O CO₂ biogênico ficou em um registro separado, fora dos totais." : undefined,
    });
    setName(""); setDescription(""); setMethodology(""); combustion.reset();
    setOpen(false);
  };

  const form = (
    <form onSubmit={handleSubmit} className="grid gap-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="stationary-name">Equipamento / Fonte *</Label>
        <Input id="stationary-name" value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Caldeira 01, Gerador de Emergência, Forno 03..." />
      </div>
      {combustion.fields}
      {combustion.yearFields}
      <div className="space-y-2">
        <Label htmlFor="stationary-description">Descrição</Label>
        <Textarea id="stationary-description" value={description} onChange={e => setDescription(e.target.value)} placeholder="Detalhes do equipamento, localização..." rows={2} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="stationary-methodology">Metodologia / Referência</Label>
        <Input id="stationary-methodology" value={methodology} onChange={e => setMethodology(e.target.value)} placeholder={combustion.fuel?.source ?? "IPCC 2006, MCTI..."} />
      </div>
      <Button type="submit" className="w-full" disabled={saving}>{saving ? "Salvando…" : "Adicionar fonte"}</Button>
    </form>
  );

  return (
    <SourceFormCard title="Combustão Estacionária" subtitle="Caldeiras, fornos, geradores, aquecedores, turbinas, incineradores" icon={Flame} iconColor="text-scope1" open={open} onOpenChange={setOpen} form={form}>
      <SourceList sources={sources.filter(s => s.scope === 1 && s.categoryId === "combustao_estacionaria")} allSources={sources} years={formYears}
        empty="Nenhum equipamento cadastrado nesta categoria." detail={s => [s.description, s.methodology].filter(Boolean).join(" · ")} onRemoveSource={onRemoveSource} />
    </SourceFormCard>
  );
}
