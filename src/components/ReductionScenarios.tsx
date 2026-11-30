import { useState } from "react";
import { Line, LineChart, ResponsiveContainer, CartesianGrid, XAxis, YAxis, Tooltip, Legend } from "recharts";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { annualScenarios, type ReductionAdvice, type ScenarioAction, type ScenarioBaseline } from "../../supabase/functions/recommend-reductions/contracts";

const format = (value: number, digits = 2) => value.toLocaleString("pt-BR", { maximumFractionDigits: digits });
const numeric = (value: string) => value.trim() === "" ? null : Number(value);

export default function ReductionScenarios({ year, total, baseline, advice }: { year: number; total: number; baseline: ScenarioBaseline; advice: ReductionAdvice }) {
  const [horizon, setHorizon] = useState(3);
  const [baseProduction, setBaseProduction] = useState<number | null>(baseline.production);
  const [production, setProduction] = useState<Record<number, number | null>>({});
  const [actions, setActions] = useState<ScenarioAction[]>(() => advice.actions.map(a => ({ scope: a.scope, categoryId: a.categoryId, selected: false, reductionPercent: a.reductionPercent, fullYear: year + 3 })));
  const futureYears = Array.from({ length: horizon }, (_, i) => year + i + 1);
  const productionByYear = Object.fromEntries(futureYears.map(y => [y, y in production ? production[y] : baseProduction]));
  const rows = annualScenarios(year, horizon, total, { ...baseline, production: baseProduction }, actions, productionByYear);
  const pending = actions.filter(a => a.selected && a.reductionPercent === null).length;
  const selected = actions.filter(a => a.selected).length;
  const hasOverlap = actions.some((a, i) => a.selected && actions.some((b, j) => j < i && b.selected && b.scope === a.scope && b.categoryId === a.categoryId));
  const last = rows[rows.length - 1];
  function updateAction(index: number, update: Partial<ScenarioAction>) {
    setActions(prev => prev.map((a, i) => i === index ? { ...a, ...update } : a));
  }

  return <section aria-labelledby="annual-scenarios-title" className="space-y-5 border-t pt-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><h3 id="annual-scenarios-title" className="text-lg font-semibold">Cenários anuais de redução</h3><p className="mt-1 text-sm text-muted-foreground">Simulação consultiva · {selected} ação(ões) selecionada(s)</p></div>
      <div className="w-44 space-y-2"><Label htmlFor="scenario-end-year">Ano final do cenário</Label><Select value={String(horizon)} onValueChange={value => setHorizon(Number(value))}><SelectTrigger id="scenario-end-year"><SelectValue /></SelectTrigger><SelectContent>{Array.from({ length: Math.min(10, 9999 - year) }, (_, i) => <SelectItem key={i} value={String(i + 1)}>{year + i + 1}</SelectItem>)}</SelectContent></Select></div>
    </div>
    <div className="space-y-3">
      {advice.actions.map((action, index) => {
        const state = actions[index];
        if (!state) return null;
        return <div key={index} className="grid items-start gap-4 border-b py-4 md:grid-cols-[minmax(0,1fr)_150px_160px]">
          <div className="min-w-0"><div className="flex items-start gap-3"><Checkbox id={`scenario-action-${index}`} checked={state.selected} onCheckedChange={v => updateAction(index, { selected: v === true })} className="mt-1" /><Label htmlFor={`scenario-action-${index}`} className="min-w-0 break-words text-sm leading-relaxed">{action.priority}. {action.title}</Label></div><p className="mt-2 pl-7 text-xs leading-relaxed text-muted-foreground break-words">{action.estimateAssumption}</p></div>
          <div className="space-y-2"><Label htmlFor={`scenario-rate-${index}`} className="text-xs">Redução na categoria (%)</Label><Input id={`scenario-rate-${index}`} type="number" min={0} max={100} step="0.1" placeholder="A estimar" value={state.reductionPercent ?? ""} onChange={e => { const value = numeric(e.target.value); if (value === null || (Number.isFinite(value) && value >= 0 && value <= 100)) updateAction(index, { reductionPercent: value }); }} /><p className="text-xs text-muted-foreground">Hipótese ajustável</p></div>
          <div className="space-y-2"><Label htmlFor={`scenario-full-${index}`} className="text-xs">Implantação completa</Label><Select value={String(state.fullYear)} onValueChange={v => updateAction(index, { fullYear: Number(v) })}><SelectTrigger id={`scenario-full-${index}`}><SelectValue /></SelectTrigger><SelectContent>{Array.from({ length: Math.min(10, 9999 - year) }, (_, i) => <SelectItem key={i} value={String(year + i + 1)}>{year + i + 1}</SelectItem>)}</SelectContent></Select></div>
        </div>;
      })}
    </div>
    {pending > 0 && <p role="status" className="text-sm text-destructive">{pending} ação(ões) selecionada(s) sem percentual estimado: não incluída(s) nos resultados quantitativos.</p>}
    {hasOverlap && <p className="text-sm text-muted-foreground">Ações na mesma categoria: considera-se apenas o maior percentual anual, evitando dupla contagem.</p>}
    <div className="flex flex-wrap items-end gap-4"><div className="w-56 space-y-2"><Label htmlFor="scenario-base-production">Produção de referência (t) · {year}</Label><Input id="scenario-base-production" type="number" min="0.001" step="any" placeholder="Não informada" value={baseProduction ?? ""} onChange={e => { const value = numeric(e.target.value); if (value === null || (Number.isFinite(value) && value > 0)) setBaseProduction(value); }} /></div><p className="max-w-xl text-xs leading-relaxed text-muted-foreground">{baseline.production ? `Registro do inventário: ${format(baseline.production)} t. ` : "Sem produção válida em toneladas no ano de referência. "}Alterações aqui são premissas da simulação, não lançamentos de produção.</p></div>
    <div className="grid gap-4 border-y py-4 sm:grid-cols-3">
      <div><p className="text-xs text-muted-foreground">Emissões evitadas em {last?.year}</p><p className="mt-1 text-xl font-semibold">{format(last?.avoided ?? 0)} <span className="text-sm font-normal">tCO₂e/ano</span></p></div>
      <div><p className="text-xs text-muted-foreground">Redução vs. sem novas ações</p><p className="mt-1 text-xl font-semibold">{format(last?.reductionPercent ?? 0)}%</p></div>
      <div><p className="text-xs text-muted-foreground">Intensidade em {last?.year}</p><p className="mt-1 text-xl font-semibold">{last?.intensity != null ? `${format(last.intensity, 4)} tCO₂e/t` : "Não calculável"}</p></div>
    </div>
    <div className="h-72 w-full min-w-0" aria-label="Comparação anual de emissões com e sem as ações selecionadas">
      <ResponsiveContainer width="100%" height="100%"><LineChart data={rows} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}><CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="year" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} /><YAxis width={70} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} tickFormatter={v => format(Number(v), 0)} /><Tooltip formatter={(v: number) => `${format(v)} tCO₂e`} labelFormatter={v => `Ano ${v}`} contentStyle={{ background: "hsl(var(--popover))", borderColor: "hsl(var(--border))", borderRadius: 6, color: "hsl(var(--popover-foreground))" }} /><Legend wrapperStyle={{ fontSize: 12 }} /><Line name="Sem novas ações" dataKey="withoutActions" stroke="hsl(var(--accent))" strokeDasharray="5 4" strokeWidth={2} dot={{ r: 3 }} /><Line name="Com ações selecionadas" dataKey="withActions" stroke="hsl(var(--primary))" strokeWidth={3} dot={{ r: 4 }} /></LineChart></ResponsiveContainer>
    </div>
    <Table><TableHeader><TableRow><TableHead>Ano</TableHead><TableHead className="min-w-36">Produção prevista (t)</TableHead><TableHead>Sem novas ações (tCO₂e)</TableHead><TableHead>Com ações (tCO₂e)</TableHead><TableHead>Evitadas (tCO₂e/ano)</TableHead><TableHead>Redução (%)</TableHead><TableHead>Intensidade (tCO₂e/t)</TableHead><TableHead>Δ intensidade vs. {year}</TableHead></TableRow></TableHeader><TableBody>{rows.map(row => <TableRow key={row.year}><TableCell className="font-medium">{row.year}</TableCell><TableCell><Input aria-label={`Produção prevista em ${row.year} (t)`} type="number" min="0.001" step="any" value={productionByYear[row.year] ?? ""} placeholder="Não informada" onChange={e => { const value = numeric(e.target.value); if (value === null || (Number.isFinite(value) && value > 0)) setProduction(prev => ({ ...prev, [row.year]: value })); }} /></TableCell><TableCell>{format(row.withoutActions)}</TableCell><TableCell>{format(row.withActions)}</TableCell><TableCell>{format(row.avoided)}</TableCell><TableCell>{format(row.reductionPercent)}%</TableCell><TableCell>{row.intensity === null ? "Não calculável" : format(row.intensity, 4)}</TableCell><TableCell>{row.intensityReductionPercent === null ? "—" : `${format(-row.intensityReductionPercent)}%`}</TableCell></TableRow>)}</TableBody></Table>
    <div className="space-y-2 text-xs leading-relaxed text-muted-foreground"><h4 className="font-semibold text-foreground">Premissas e fórmulas do cenário</h4><p>Sem novas ações = emissões de {year} × (produção prevista ÷ produção de referência). Mantêm-se mix de fontes, fatores de emissão e intensidade de referência. Produção futura inicialmente constante e ajustável por ano; não é uma previsão de demanda.</p><p>Implantação linear do ano seguinte à referência até o ano de implantação completa. Emissões evitadas = emissões da categoria × escala de produção × percentual anual de redução. Intensidade = emissões com ações ÷ produção prevista. Δ intensidade compara com emissões de {year} ÷ produção de referência.</p><p>Sem produção de referência ou prevista, a projeção usa emissões constantes e a intensidade não é calculável. Sem ações selecionadas, os cenários coincidem. CO₂ biogênico fica fora dos totais. Estimativas não comprovam viabilidade, não somam compensações e não alteram metas, ações ou inventário.</p></div>
  </section>;
}