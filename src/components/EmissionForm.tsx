import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  EmissionSource, SCOPE1_CATEGORIES, SCOPE2_CATEGORIES, SCOPE3_CATEGORIES,
  GHG_GASES, INPUT_UNITS, DEFAULT_GWP, YEARS, calculateEmission, getCategoryLabel,
  type GHGGas
} from "@/data/ghgData";
import { Plus, Calculator, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Props {
  sources: EmissionSource[];
  onAddSource: (source: EmissionSource) => void;
  onRemoveSource: (id: string) => void;
}

const scopeBadgeClass: Record<number, string> = {
  1: "bg-scope1/15 text-scope1 border-scope1/30",
  2: "bg-scope2/15 text-scope2 border-scope2/30",
  3: "bg-scope3/15 text-scope3 border-scope3/30",
};

export default function EmissionForm({ sources, onAddSource, onRemoveSource }: Props) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<1 | 2 | 3>(1);
  const [categoryId, setCategoryId] = useState("");
  const [source, setSource] = useState("");
  const [description, setDescription] = useState("");
  const [gas, setGas] = useState<GHGGas>("CO2");
  const [inputUnit, setInputUnit] = useState("L");
  const [emissionFactor, setEmissionFactor] = useState("");
  const [emissionFactorUnit, setEmissionFactorUnit] = useState("");
  const [methodology, setMethodology] = useState("");
  const [isBiomass, setIsBiomass] = useState(false);
  const [yearData, setYearData] = useState<Record<number, string>>(
    Object.fromEntries(YEARS.map(y => [y, ""]))
  );

  const categories =
    scope === 1 ? SCOPE1_CATEGORIES :
    scope === 2 ? SCOPE2_CATEGORIES :
    SCOPE3_CATEGORIES;

  const gwp = DEFAULT_GWP[gas] || 1;

  const resetForm = () => {
    setScope(1);
    setCategoryId("");
    setSource("");
    setDescription("");
    setGas("CO2");
    setInputUnit("L");
    setEmissionFactor("");
    setEmissionFactorUnit("");
    setMethodology("");
    setIsBiomass(false);
    setYearData(Object.fromEntries(YEARS.map(y => [y, ""])));
  };

  const handleSubmit = () => {
    if (!source.trim() || !categoryId || !emissionFactor) {
      toast({ title: "Campos obrigatórios", description: "Preencha fonte, categoria e fator de emissão.", variant: "destructive" });
      return;
    }

    const ef = parseFloat(emissionFactor);
    const years: EmissionSource["years"] = {};
    for (const y of YEARS) {
      const ad = parseFloat(yearData[y] || "0");
      years[y] = {
        activityData: ad,
        emission: inputUnit === "tCO2e" ? ad : calculateEmission(ad, ef, gwp),
      };
    }

    const newSource: EmissionSource = {
      id: crypto.randomUUID(),
      scope,
      categoryId,
      source: source.trim(),
      description: description.trim(),
      gas,
      inputUnit,
      emissionFactor: ef,
      emissionFactorUnit: emissionFactorUnit || `kgCO2e/${inputUnit}`,
      gwp,
      years,
      isBiomass,
      methodology: methodology || "Dados informados pelo usuário",
    };

    onAddSource(newSource);
    toast({ title: "Fonte adicionada", description: `${newSource.source} cadastrada com sucesso.` });
    resetForm();
    setOpen(false);
  };

  return (
    <Card className="animate-fade-in">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="font-display">Cadastro de Fontes de Emissão</CardTitle>
          <p className="text-xs text-muted-foreground mt-1">
            Adicione livremente suas fontes de emissão por escopo e categoria do GHG Protocol
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1">
              <Plus className="h-4 w-4" /> Nova Fonte
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="font-display">Adicionar Fonte de Emissão</DialogTitle>
            </DialogHeader>

            <div className="grid gap-4">
              {/* Escopo e Categoria */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Escopo *</Label>
                  <Select value={String(scope)} onValueChange={v => { setScope(Number(v) as 1|2|3); setCategoryId(""); }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Escopo 1 – Emissões Diretas</SelectItem>
                      <SelectItem value="2">Escopo 2 – Energia</SelectItem>
                      <SelectItem value="3">Escopo 3 – Outras Indiretas</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Categoria *</Label>
                  <Select value={categoryId} onValueChange={setCategoryId}>
                    <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                    <SelectContent>
                      {categories.map(c => (
                        <SelectItem key={c.id} value={c.id}>
                          <span className="text-sm">{c.label}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {categoryId && (
                    <p className="text-xs text-muted-foreground">
                      {categories.find(c => c.id === categoryId)?.description}
                    </p>
                  )}
                </div>
              </div>

              {/* Fonte e Descrição */}
              <div className="space-y-2">
                <Label>Nome da Fonte *</Label>
                <Input value={source} onChange={e => setSource(e.target.value)} placeholder="Ex: Geradores a Diesel, Frota de Caminhões..." />
              </div>
              <div className="space-y-2">
                <Label>Descrição</Label>
                <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Descreva a atividade emissora..." rows={2} />
              </div>

              {/* Gás, Unidade, Fator */}
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-2">
                  <Label>Gás GEE</Label>
                  <Select value={gas} onValueChange={v => setGas(v as GHGGas)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {GHG_GASES.map(g => (
                        <SelectItem key={g} value={g}>{g} (GWP: {DEFAULT_GWP[g]})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Unidade de Entrada</Label>
                  <Select value={inputUnit} onValueChange={setInputUnit}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {INPUT_UNITS.map(u => (
                        <SelectItem key={u.id} value={u.id}>{u.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Fator de Emissão *</Label>
                  <Input type="number" step="any" value={emissionFactor} onChange={e => setEmissionFactor(e.target.value)} placeholder="Ex: 2.6" />
                  <Input className="mt-1" value={emissionFactorUnit} onChange={e => setEmissionFactorUnit(e.target.value)} placeholder={`Ex: kgCO2/${inputUnit}`} />
                </div>
              </div>

              {/* Fórmula e GWP */}
              <div className="flex items-center gap-2 p-3 rounded-lg bg-muted text-sm">
                <Calculator className="h-4 w-4 text-primary shrink-0" />
                <span>
                  <strong>Fórmula:</strong> Emissão (tCO₂e) = Dado de Atividade × {emissionFactor || "FE"} × {gwp} ÷ 1000
                </span>
              </div>

              {/* Dados por ano */}
              <div className="space-y-2">
                <Label>Dados de Atividade por Ano ({inputUnit})</Label>
                <div className="grid grid-cols-3 gap-3">
                  {YEARS.map(y => (
                    <div key={y} className="space-y-1">
                      <Label className="text-xs text-muted-foreground">{y}</Label>
                      <Input
                        type="number"
                        step="any"
                        value={yearData[y]}
                        onChange={e => setYearData(prev => ({ ...prev, [y]: e.target.value }))}
                        placeholder="0"
                      />
                      {emissionFactor && yearData[y] && (
                        <p className="text-xs text-primary">
                          = {(inputUnit === "tCO2e"
                            ? parseFloat(yearData[y])
                            : calculateEmission(parseFloat(yearData[y]), parseFloat(emissionFactor), gwp)
                          ).toFixed(1)} tCO₂e
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Metodologia e Biomassa */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Metodologia / Referência</Label>
                  <Input value={methodology} onChange={e => setMethodology(e.target.value)} placeholder="Ex: IPCC 2006, DEFRA, MCTI..." />
                </div>
                <div className="space-y-2">
                  <Label>Tipo</Label>
                  <Select value={isBiomass ? "biomassa" : "fossil"} onValueChange={v => setIsBiomass(v === "biomassa")}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fossil">Fóssil / Processo</SelectItem>
                      <SelectItem value="biomassa">CO₂ Biogênico (Biomassa)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button onClick={handleSubmit} className="w-full">Adicionar Fonte de Emissão</Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>

      <CardContent>
        {sources.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            Nenhuma fonte cadastrada. Clique em "Nova Fonte" para começar seu inventário.
          </p>
        ) : (
          <div className="space-y-2">
            {sources.map(s => (
              <div key={s.id} className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors">
                <div className="flex items-center gap-3">
                  <Badge variant="outline" className={`text-xs ${scopeBadgeClass[s.scope]}`}>
                    E{s.scope}
                  </Badge>
                  <div>
                    <p className="text-sm font-medium">{s.source}</p>
                    <p className="text-xs text-muted-foreground">
                      {getCategoryLabel(s.scope, s.categoryId)} · {s.gas} · {s.methodology}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular-nums">
                      {(s.years[YEARS[2]]?.emission || 0).toLocaleString("pt-BR")} tCO₂e
                    </p>
                    <p className="text-xs text-muted-foreground">{YEARS[2]}</p>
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
