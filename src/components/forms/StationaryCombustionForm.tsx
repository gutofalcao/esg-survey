import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Trash2, Plus, Flame, Calculator } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { type Fuel } from "@/data/fuelDatabase";
import { useReferenceData } from "@/hooks/useReferenceData";
import { EmissionSource, YEARS } from "@/data/ghgData";
import { combustionSources } from "@/lib/emissionMath";
import { useToast } from "@/hooks/use-toast";

interface Props {
  sources: EmissionSource[];
  onAddSource: (source: EmissionSource) => void | Promise<void>;
  onRemoveSource: (id: string) => void;
  years?: number[];
}

export default function StationaryCombustionForm({ sources, onAddSource, onRemoveSource, years: yearsProp }: Props) {
  const formYears = (yearsProp && yearsProp.length > 0 ? yearsProp : YEARS).slice().sort((a, b) => a - b);
  const latestYear = formYears[formYears.length - 1];
  const { toast } = useToast();
  const { fuels: ALL_FUELS, gwp: GWP } = useReferenceData();
  const [open, setOpen] = useState(false);
  const [fuelId, setFuelId] = useState("");
  const [equipmentName, setEquipmentName] = useState("");
  const [description, setDescription] = useState("");
  const [customEF, setCustomEF] = useState("");
  const [methodology, setMethodology] = useState("");
  const [yearData, setYearData] = useState<Record<number, string>>(
    Object.fromEntries(formYears.map(y => [y, ""]))
  );

  const stationaryFuels = ALL_FUELS.filter(f => f.category !== "biomass" || true); // all fuels can be used
  const selectedFuel = stationaryFuels.find(f => f.id === fuelId);
  const effectiveEF = customEF ? parseFloat(customEF) : (selectedFuel?.co2_ef || 0);

  const resetForm = () => {
    setFuelId(""); setEquipmentName(""); setDescription(""); setCustomEF("");
    setMethodology("");
    setYearData(Object.fromEntries(formYears.map(y => [y, ""])));
  };

  const build = (fuel: Fuel, activity: Record<number, number>) => combustionSources(fuel, {
    categoryId: "combustao_estacionaria", name: equipmentName.trim() || fuel.name, description: description.trim(),
    methodology: methodology || fuel.source, activity,
    co2Factor: customEF ? parseFloat(customEF) : undefined, gwp: { CH4: GWP.CH4, N2O: GWP.N2O },
  });
  /** Emissão que entra no Escopo 1 (sem o CO₂ biogênico) para a prévia de um ano. */
  const calcEmission = (ad: number, fuel: Fuel) =>
    build(fuel, { 0: ad }).filter(x => !x.isBiomass).reduce((sum, x) => sum + x.years[0].emission, 0);
  const calcBiogenic = (ad: number, fuel: Fuel) =>
    build(fuel, { 0: ad }).filter(x => x.isBiomass).reduce((sum, x) => sum + x.years[0].emission, 0);

  const handleSubmit = async () => {
    if (!equipmentName.trim() || !fuelId || !selectedFuel) {
      toast({ title: "Campos obrigatórios", description: "Preencha equipamento e combustível.", variant: "destructive" });
      return;
    }
    const created = build(selectedFuel, Object.fromEntries(formYears.map(y => [y, parseFloat(yearData[y] || "0") || 0])));
    for (const source of created) await onAddSource(source);

    toast({
      title: "Fonte adicionada",
      description: created.some(x => x.isBiomass)
        ? `${equipmentName}: o CO₂ biogênico foi lançado em uma fonte separada, fora dos totais.`
        : `${equipmentName} cadastrado com sucesso.`,
    });
    resetForm();
    setOpen(false);
  };

  const filtered = sources.filter(s => s.scope === 1 && s.categoryId === "combustao_estacionaria");

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="font-display flex items-center gap-2 text-base">
            <Flame className="h-5 w-5 text-scope1" />
            Combustão Estacionária
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-1">
            Caldeiras, fornos, geradores, aquecedores, turbinas, incineradores
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1"><Plus className="h-4 w-4" /> Adicionar</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="font-display">Combustão Estacionária</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4">
              <div className="space-y-2">
                <Label>Equipamento / Fonte *</Label>
                <Input value={equipmentName} onChange={e => setEquipmentName(e.target.value)} placeholder="Ex: Caldeira 01, Gerador de Emergência, Forno 03..." />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Combustível *</Label>
                  <Select value={fuelId} onValueChange={setFuelId}>
                    <SelectTrigger><SelectValue placeholder="Selecione o combustível" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__header_fossil" disabled>── Fósseis Líquidos ──</SelectItem>
                      {ALL_FUELS.filter(f => f.category === "fossil_liquid").map(f => (
                        <SelectItem key={f.id} value={f.id}>{f.name} ({f.unit})</SelectItem>
                      ))}
                      <SelectItem value="__header_gas" disabled>── Fósseis Gasosos ──</SelectItem>
                      {ALL_FUELS.filter(f => f.category === "fossil_gas").map(f => (
                        <SelectItem key={f.id} value={f.id}>{f.name} ({f.unit})</SelectItem>
                      ))}
                      <SelectItem value="__header_solid" disabled>── Fósseis Sólidos ──</SelectItem>
                      {ALL_FUELS.filter(f => f.category === "fossil_solid").map(f => (
                        <SelectItem key={f.id} value={f.id}>{f.name} ({f.unit})</SelectItem>
                      ))}
                      <SelectItem value="__header_bio" disabled>── Biomassa ──</SelectItem>
                      {ALL_FUELS.filter(f => f.category === "biomass").map(f => (
                        <SelectItem key={f.id} value={f.id}>{f.name} ({f.unit})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Fator de Emissão CO₂ (kg/{selectedFuel?.unit || "un"})</Label>
                  <Input
                    type="number" step="any"
                    value={customEF || (selectedFuel?.co2_ef?.toString() ?? "")}
                    onChange={e => setCustomEF(e.target.value)}
                    placeholder="Automático pelo combustível"
                  />
                  <p className="text-xs text-muted-foreground">
                    {selectedFuel ? `Padrão: ${selectedFuel.co2_ef} (${selectedFuel.source})` : "Selecione um combustível"}
                  </p>
                </div>
              </div>

              {selectedFuel && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-muted text-xs">
                  <Calculator className="h-4 w-4 text-primary shrink-0" />
                  <span>
                    <strong>CO₂:</strong> {effectiveEF} kg/{selectedFuel.unit} · 
                    <strong> CH₄:</strong> {selectedFuel.ch4_ef} × GWP {GWP.CH4} · 
                    <strong> N₂O:</strong> {selectedFuel.n2o_ef} × GWP {GWP.N2O}
                    {!!selectedFuel.co2_biogenic && <> · <strong>CO₂ biogênico:</strong> {selectedFuel.co2_biogenic} kg/{selectedFuel.unit} <Badge variant="outline" className="ml-1 text-xs">fora dos totais</Badge></>}
                  </span>
                </div>
              )}

              <div className="space-y-2">
                <Label>Descrição adicional</Label>
                <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Detalhes do equipamento, localização..." rows={2} />
              </div>

              <div className="space-y-2">
                <Label>Consumo por Ano ({selectedFuel?.unit || "unidade"})</Label>
                <div className="grid grid-cols-3 gap-3">
                  {formYears.map(y => (
                    <div key={y} className="space-y-1">
                      <Label className="text-xs text-muted-foreground">{y}</Label>
                      <Input
                        type="number" step="any"
                        value={yearData[y] || ""}
                        onChange={e => setYearData(prev => ({ ...prev, [y]: e.target.value }))}
                        placeholder="0"
                      />
                      {selectedFuel && yearData[y] && parseFloat(yearData[y]) > 0 && (
                        <p className="text-xs text-primary font-medium">
                          = {calcEmission(parseFloat(yearData[y]), selectedFuel).toFixed(2)} tCO₂e
                          {!!selectedFuel.co2_biogenic && <span className="block font-normal text-muted-foreground">+ {calcBiogenic(parseFloat(yearData[y]), selectedFuel).toFixed(2)} t CO₂ biogênico</span>}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Metodologia / Referência</Label>
                <Input value={methodology} onChange={e => setMethodology(e.target.value)} placeholder={selectedFuel?.source || "IPCC 2006, MCTI..."} />
              </div>

              <Button onClick={handleSubmit} className="w-full">Adicionar Fonte</Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Nenhum equipamento cadastrado nesta categoria.</p>
        ) : (
          <div className="space-y-2">
            {filtered.map(s => (
              <div key={s.id} className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors">
                <div>
                  <p className="text-sm font-medium">{s.source}</p>
                  <p className="text-xs text-muted-foreground">{s.description} · {s.methodology}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular-nums">
                      {(s.years[latestYear]?.emission || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} tCO₂e
                    </p>
                    <p className="text-xs text-muted-foreground">{latestYear}</p>
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => onRemoveSource(s.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
