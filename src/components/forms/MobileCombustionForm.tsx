import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Trash2, Plus, Car, Calculator } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { VEHICLE_TYPES } from "@/data/fuelDatabase";
import { useReferenceData } from "@/hooks/useReferenceData";
import { EmissionSource, YEARS, DEFAULT_GWP } from "@/data/ghgData";
import { useToast } from "@/hooks/use-toast";

interface Props {
  sources: EmissionSource[];
  onAddSource: (source: EmissionSource) => void;
  onRemoveSource: (id: string) => void;
}

export default function MobileCombustionForm({ sources, onAddSource, onRemoveSource }: Props) {
  const { toast } = useToast();
  const { fuels: ALL_FUELS } = useReferenceData();
  const [open, setOpen] = useState(false);
  const [vehicleTypeId, setVehicleTypeId] = useState("");
  const [fleetName, setFleetName] = useState("");
  const [description, setDescription] = useState("");
  const [fuelId, setFuelId] = useState("");
  const [customEF, setCustomEF] = useState("");
  const [quantity, setQuantity] = useState("");
  const [yearData, setYearData] = useState<Record<number, string>>(
    Object.fromEntries(YEARS.map(y => [y, ""]))
  );

  const selectedVehicle = VEHICLE_TYPES.find(v => v.id === vehicleTypeId);
  const effectiveFuelId = fuelId || selectedVehicle?.defaultFuelId || "";
  const selectedFuel = ALL_FUELS.find(f => f.id === effectiveFuelId);
  const isBiomass = selectedFuel?.category === "biomass";
  const effectiveEF = customEF ? parseFloat(customEF) : (selectedFuel?.co2_ef || 0);

  const calcEmission = (ad: number) => {
    if (!selectedFuel) return 0;
    const co2 = ad * effectiveEF / 1000;
    const ch4 = ad * selectedFuel.ch4_ef * DEFAULT_GWP.CH4 / 1000;
    const n2o = ad * selectedFuel.n2o_ef * DEFAULT_GWP.N2O / 1000;
    return co2 + ch4 + n2o;
  };

  const resetForm = () => {
    setVehicleTypeId(""); setFleetName(""); setDescription(""); setFuelId(""); setCustomEF(""); setQuantity("");
    setYearData(Object.fromEntries(YEARS.map(y => [y, ""])));
  };

  const handleSubmit = () => {
    if (!fleetName.trim() || !effectiveFuelId) {
      toast({ title: "Campos obrigatórios", description: "Preencha frota/veículo e combustível.", variant: "destructive" });
      return;
    }
    const fuel = selectedFuel!;
    const years: EmissionSource["years"] = {};
    for (const y of YEARS) {
      const ad = parseFloat(yearData[y] || "0");
      years[y] = { activityData: ad, emission: calcEmission(ad) };
    }

    onAddSource({
      id: crypto.randomUUID(), scope: 1, categoryId: "combustao_movel",
      source: fleetName.trim(),
      description: `${selectedVehicle?.name || ""} – ${fuel.name}${quantity ? ` (${quantity} veículos)` : ""}${description ? " – " + description.trim() : ""}`,
      gas: "CO2", inputUnit: fuel.unit, emissionFactor: effectiveEF,
      emissionFactorUnit: `kgCO2/${fuel.unit}`, gwp: 1, years, isBiomass,
      methodology: fuel.source,
    });

    toast({ title: "Fonte adicionada", description: `${fleetName} cadastrado.` });
    resetForm(); setOpen(false);
  };

  const filtered = sources.filter(s => s.scope === 1 && s.categoryId === "combustao_movel");

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="font-display flex items-center gap-2 text-base">
            <Car className="h-5 w-5 text-scope1" /> Combustão Móvel
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-1">Frota própria: carros, caminhões, ônibus, empilhadeiras, tratores, embarcações</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1"><Plus className="h-4 w-4" /> Adicionar</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle className="font-display">Combustão Móvel</DialogTitle></DialogHeader>
            <div className="grid gap-4">
              <div className="space-y-2">
                <Label>Nome da Frota / Veículo *</Label>
                <Input value={fleetName} onChange={e => setFleetName(e.target.value)} placeholder="Ex: Frota de Caminhões, Veículo Leve 01..." />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Tipo de Veículo</Label>
                  <Select value={vehicleTypeId} onValueChange={v => { setVehicleTypeId(v); setFuelId(""); }}>
                    <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                    <SelectContent>
                      {VEHICLE_TYPES.map(v => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Quantidade de Veículos</Label>
                  <Input type="number" value={quantity} onChange={e => setQuantity(e.target.value)} placeholder="Opcional" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Combustível *</Label>
                  <Select value={effectiveFuelId} onValueChange={setFuelId}>
                    <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                    <SelectContent>
                      {ALL_FUELS.map(f => <SelectItem key={f.id} value={f.id}>{f.name} ({f.unit})</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Fator de Emissão CO₂ (kg/{selectedFuel?.unit || "un"})</Label>
                  <Input type="number" step="any" value={customEF || (selectedFuel?.co2_ef?.toString() ?? "")} onChange={e => setCustomEF(e.target.value)} />
                  {selectedFuel && <p className="text-xs text-muted-foreground">Padrão: {selectedFuel.co2_ef} ({selectedFuel.source})</p>}
                </div>
              </div>

              {selectedFuel && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-muted text-xs">
                  <Calculator className="h-4 w-4 text-primary shrink-0" />
                  <span><strong>CO₂:</strong> {effectiveEF} · <strong>CH₄:</strong> {selectedFuel.ch4_ef} × {DEFAULT_GWP.CH4} · <strong>N₂O:</strong> {selectedFuel.n2o_ef} × {DEFAULT_GWP.N2O}</span>
                </div>
              )}

              <div className="space-y-2">
                <Label>Descrição</Label>
                <Textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} placeholder="Detalhes da frota..." />
              </div>

              <div className="space-y-2">
                <Label>Consumo Total por Ano ({selectedFuel?.unit || "unidade"})</Label>
                <div className="grid grid-cols-3 gap-3">
                  {YEARS.map(y => (
                    <div key={y} className="space-y-1">
                      <Label className="text-xs text-muted-foreground">{y}</Label>
                      <Input type="number" step="any" value={yearData[y]} onChange={e => setYearData(p => ({ ...p, [y]: e.target.value }))} placeholder="0" />
                      {yearData[y] && parseFloat(yearData[y]) > 0 && <p className="text-xs text-primary font-medium">= {calcEmission(parseFloat(yearData[y])).toFixed(2)} tCO₂e</p>}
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
          <p className="text-sm text-muted-foreground text-center py-4">Nenhum veículo/frota cadastrado.</p>
        ) : (
          <div className="space-y-2">
            {filtered.map(s => (
              <div key={s.id} className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors">
                <div>
                  <p className="text-sm font-medium">{s.source}</p>
                  <p className="text-xs text-muted-foreground">{s.description}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular-nums">{(s.years[YEARS[2]]?.emission || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} tCO₂e</p>
                    <p className="text-xs text-muted-foreground">{YEARS[2]}</p>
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
