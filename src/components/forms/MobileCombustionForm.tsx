import { useState } from "react";
import { Car } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SourceFormCard, SourceList, sortedYears, type SourceFormProps } from "@/components/forms/SourceFormParts";
import { useCombustionFields } from "@/components/forms/useCombustionFields";
import { VEHICLE_TYPES } from "@/data/fuelDatabase";
import { toast } from "@/hooks/use-toast";

export default function MobileCombustionForm({ sources, onAddSource, onRemoveSource, years }: SourceFormProps) {
  const formYears = sortedYears(years);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [vehicleTypeId, setVehicleTypeId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("");
  const vehicle = VEHICLE_TYPES.find(v => v.id === vehicleTypeId);
  const combustion = useCombustionFields("combustao_movel", formYears, vehicle?.defaultFuelId);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const { sources: created, error } = combustion.build({
      name: name.trim(),
      description: [vehicle?.name, quantity ? `${quantity} veículos` : "", description.trim()].filter(Boolean).join(" – "),
    });
    if (!name.trim() || error) {
      toast({ title: "Confira os dados", description: name.trim() ? error : "Informe a frota ou o veículo.", variant: "destructive" });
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
    setVehicleTypeId(""); setName(""); setDescription(""); setQuantity(""); combustion.reset();
    setOpen(false);
  };

  const form = (
    <form onSubmit={handleSubmit} className="grid gap-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="mobile-name">Nome da frota / veículo *</Label>
        <Input id="mobile-name" value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Frota de Caminhões, Veículo Leve 01..." />
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="mobile-vehicle">Tipo de veículo</Label>
          <Select value={vehicleTypeId} onValueChange={value => { setVehicleTypeId(value); combustion.clearFuel(); }}>
            <SelectTrigger id="mobile-vehicle"><SelectValue placeholder="Selecione..." /></SelectTrigger>
            <SelectContent>{VEHICLE_TYPES.map(v => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="mobile-quantity">Quantidade de veículos</Label>
          <Input id="mobile-quantity" type="number" min="1" step="1" value={quantity} onChange={e => setQuantity(e.target.value)} placeholder="Opcional" />
        </div>
      </div>
      {combustion.fields}
      {combustion.yearFields}
      <div className="space-y-2">
        <Label htmlFor="mobile-description">Descrição</Label>
        <Textarea id="mobile-description" value={description} onChange={e => setDescription(e.target.value)} rows={2} placeholder="Detalhes da frota..." />
      </div>
      <Button type="submit" className="w-full" disabled={saving}>{saving ? "Salvando…" : "Adicionar fonte"}</Button>
    </form>
  );

  return (
    <SourceFormCard title="Combustão Móvel" subtitle="Frota própria: carros, caminhões, ônibus, empilhadeiras, tratores, embarcações" icon={Car} iconColor="text-scope1" open={open} onOpenChange={setOpen} form={form}>
      <SourceList sources={sources.filter(s => s.scope === 1 && s.categoryId === "combustao_movel")} allSources={sources} years={formYears}
        empty="Nenhum veículo ou frota cadastrado." detail={s => s.description} onRemoveSource={onRemoveSource} />
    </SourceFormCard>
  );
}
