import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, FlaskConical, RotateCcw, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import EmissionsSummary from "@/components/EmissionsSummary";
import EmissionsChart from "@/components/EmissionsChart";
import { defaultSimulationRates, publicChartSources, publicInventories, publicInventoryScenarios, simulationYears, type PublicInventory } from "@/lib/publicInventorySimulation";

const fmt = (value: number, digits = 3) => value.toLocaleString("pt-BR", { maximumFractionDigits: digits });

function InventoryWorkspace({ inventory }: { inventory: PublicInventory }) {
  const [rates, setRates] = useState<Record<number, number>>(defaultSimulationRates);
  const [scope1, setScope1] = useState(true);
  const [scope2, setScope2] = useState(true);
  const scenarios = publicInventoryScenarios(inventory, rates, scope1, scope2);
  const sources = publicChartSources(inventory, scenarios);
  return <div className="space-y-6">
    <div className="flex flex-wrap items-baseline gap-3"><h2 className="font-display text-2xl font-bold">{inventory.name}</h2><span className="text-sm text-muted-foreground">Inventário publicado · {inventory.year}</span><Badge variant="outline">Escopo 2: {inventory.scope2Method}</Badge></div>
    <EmissionsSummary sources={sources} years={[inventory.year]} selectedYear={inventory.year} />
    <Tabs defaultValue="scenarios" className="space-y-6">
      <TabsList className="flex h-auto flex-wrap justify-start gap-1"><TabsTrigger value="scenarios">Cenários</TabsTrigger><TabsTrigger value="inventory">Inventário público</TabsTrigger><TabsTrigger value="sources">Fontes e verificação</TabsTrigger></TabsList>
      <TabsContent value="scenarios" className="space-y-6">
        <section className="space-y-4" aria-labelledby="public-scenario-heading">
          <div className="flex flex-wrap items-center justify-between gap-3"><h3 id="public-scenario-heading" className="text-lg font-semibold">Redução operacional · 2027–2029</h3><Button variant="outline" size="sm" onClick={() => { setRates(defaultSimulationRates()); setScope1(true); setScope2(true); }}><RotateCcw className="mr-2 h-4 w-4" />Restaurar premissas</Button></div>
          <p className="text-sm text-muted-foreground">Hipóteses, não metas oficiais: reduções acumuladas de 5%, 10% e 15% sobre a base publicada. Atividade constante; escopo 3 mantido constante.</p>
          <div className="flex flex-wrap gap-6"><div className="flex items-center gap-2"><Checkbox id="demo-scope1" checked={scope1} onCheckedChange={v => setScope1(v === true)} /><Label htmlFor="demo-scope1">Aplicar ao escopo 1</Label></div><div className="flex items-center gap-2"><Checkbox id="demo-scope2" checked={scope2} onCheckedChange={v => setScope2(v === true)} /><Label htmlFor="demo-scope2">Aplicar ao escopo 2</Label></div></div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">{simulationYears.map(year => <div key={year} className="space-y-2"><Label htmlFor={`demo-rate-${year}`}>Redução acumulada em {year} (%)</Label><Input id={`demo-rate-${year}`} type="number" min="0" max="100" step="0.1" value={rates[year] ?? 0} onChange={e => { const value = Number(e.target.value); if (Number.isFinite(value) && value >= 0 && value <= 100) setRates(prev => ({ ...prev, [year]: value })); }} /></div>)}</div>
        </section>
        <p className="text-sm font-medium text-muted-foreground">{inventory.year}: inventário publicado · 2027, 2028 e 2029: simulações não verificadas</p>
        <EmissionsChart sources={sources} years={[inventory.year, ...simulationYears]} selectedYear={2029} />
        <section className="space-y-3" aria-labelledby="demo-results"><h3 id="demo-results" className="text-lg font-semibold">Resultados anuais</h3>
          <Table><TableHeader><TableRow><TableHead>Ano simulado</TableHead><TableHead>Escopos 1 + 2 (tCO₂e)</TableHead><TableHead>Escopo 3 (tCO₂e)</TableHead><TableHead>Total (tCO₂e)</TableHead><TableHead>Evitadas (tCO₂e/ano)</TableHead><TableHead>Redução do total (%)</TableHead><TableHead>Intensidade operacional</TableHead></TableRow></TableHeader><TableBody>{scenarios.map(row => <TableRow key={row.year}><TableCell>{row.year}</TableCell><TableCell>{fmt(row.scope1 + row.scope2)}</TableCell><TableCell>{fmt(row.scope3)}</TableCell><TableCell>{fmt(row.total)}</TableCell><TableCell>{fmt(row.avoided)}</TableCell><TableCell>{fmt(row.reductionPercent)}%</TableCell><TableCell>{row.intensity === null ? "Não calculável" : fmt(row.intensity, 5)}</TableCell></TableRow>)}</TableBody></Table>
          <p className="text-xs leading-relaxed text-muted-foreground">Intensidade: {inventory.intensity === null ? "não disponível na fonte; nenhum volume de atividade foi inventado." : `${inventory.intensityUnit}. Indicador publicado (${fmt(inventory.intensity, 5)}) × (escopos 1 + 2 simulados ÷ escopos 1 + 2 da base), com atividade constante. Não é a intensidade dos três escopos.`}</p>
        </section>
        <section className="space-y-3 border-t pt-5"><h3 className="text-lg font-semibold">Ações candidatas para avaliação</h3>{inventory.candidates.map((text, i) => <p key={i} className="text-sm leading-relaxed">{text}</p>)}<p className="text-xs text-muted-foreground">Sugestões do estudo anterior, não uma nova análise por IA. As taxas acima são sensibilidades; não quantificam o potencial comprovado destas ações.</p></section>
      </TabsContent>
      <TabsContent value="inventory" className="space-y-5">
        <h3 className="text-lg font-semibold">Totais publicados · {inventory.year}</h3>
        <Table><TableHeader><TableRow><TableHead>Escopo</TableHead><TableHead>Emissões publicadas (tCO₂e)</TableHead><TableHead>Detalhamento</TableHead></TableRow></TableHeader><TableBody>{inventory.scopes.map((value, i) => <TableRow key={i}><TableCell>Escopo {i + 1}</TableCell><TableCell>{fmt(value)}</TableCell><TableCell>Agregado; sem distribuição por gás ou categoria</TableCell></TableRow>)}</TableBody></Table>
        <p className="text-sm">CO₂ biogênico separado: {inventory.biogenic === null ? "não transcrito na base consultada; não equivale a zero." : `${fmt(inventory.biogenic)} t de CO₂. Não incluído nos totais nem nas reduções.`}</p>
        <p className="text-sm leading-relaxed text-muted-foreground">{inventory.limits}</p>
      </TabsContent>
      <TabsContent value="sources" className="space-y-5">
        <h3 className="text-lg font-semibold">Origem e limites de verificação</h3><p className="text-sm leading-relaxed">{inventory.assurance}</p><p className="text-sm text-muted-foreground">Páginas do documento: {inventory.pages}</p><Button asChild variant="outline"><a href={inventory.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 h-4 w-4" />Documento de referência</a></Button><p className="text-sm leading-relaxed text-muted-foreground">{inventory.limits}</p><p className="text-sm font-medium">A verificação se refere à base publicada e ao perímetro indicado, não às simulações de 2027–2029. As empresas não formam um ranking.</p>
      </TabsContent>
    </Tabs>
  </div>;
}

export default function PublicInventories() {
  const navigate = useNavigate();
  const [selected, setSelected] = useState(publicInventories[0].id);
  const inventory = publicInventories.find(item => item.id === selected) ?? publicInventories[0];
  return <div className="min-h-screen bg-background">
    <header className="sticky top-0 z-20 border-b bg-card shadow-sm"><div className="container flex flex-wrap items-center justify-between gap-3 py-3"><div className="flex min-w-0 items-center gap-3"><FlaskConical className="h-5 w-5 shrink-0 text-primary" /><h1 className="text-base font-semibold">Inventários de demonstração</h1></div><Button variant="outline" size="sm" onClick={() => navigate("/")}><ArrowLeft className="mr-2 h-4 w-4" />Voltar ao inventário</Button></div></header>
    <main className="container space-y-6 py-6">
      <div className="space-y-2 border-l-4 border-primary pl-4"><Badge variant="secondary">Ambiente de demonstração</Badge><p className="text-sm leading-relaxed text-muted-foreground">Bases públicas reais e projeções hipotéticas. Nenhum lançamento é gravado nas organizações; os ajustes são temporários. Esta área não testa cadastro, importação, auditoria, relatórios ou análise por IA.</p></div>
      <div className="max-w-sm space-y-2"><Label htmlFor="public-company">Empresa de demonstração</Label><Select value={selected} onValueChange={setSelected}><SelectTrigger id="public-company"><SelectValue /></SelectTrigger><SelectContent>{publicInventories.map(item => <SelectItem key={item.id} value={item.id}>{item.name} · {item.year}</SelectItem>)}</SelectContent></Select></div>
      <InventoryWorkspace key={inventory.id} inventory={inventory} />
    </main>
  </div>;
}