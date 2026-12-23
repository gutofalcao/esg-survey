import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Calendar, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { EmissionSource } from "@/data/ghgData";
import { MONTH_LABELS, type PeriodEntry, type MonthlyTarget } from "@/hooks/usePeriodMonitoring";
import { countedEntries, frequencyType, monthlyTonnes, periodCount } from "@/lib/periodMath";
import { Label } from "@/components/ui/label";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import MoMYoYCharts from "./MoMYoYCharts";

interface Props {
  year: number;
  years: number[];
  onYearChange: (y: number) => void;
  sources: EmissionSource[];
  entries: PeriodEntry[];
  previousEntries: PeriodEntry[];
  targets: MonthlyTarget[];
}

export default function PeriodMonitoringDashboard({ year, years, onYearChange, sources: allSources, entries, previousEntries, targets }: Props) {
  const [scopeFilter, setScopeFilter] = useState<"all" | "1" | "2" | "3">("all");

  // CO₂ biogênico é reportado à parte e não entra no monitoramento de metas.
  const sources = useMemo(() => allSources.filter(s => !s.isBiomass), [allSources]);
  const filteredSources = useMemo(
    () => scopeFilter === "all" ? sources : sources.filter(s => s.scope === Number(scopeFilter)),
    [sources, scopeFilter]
  );
  const filteredEntries = useMemo(() => {
    const ids = new Set(filteredSources.map(s => s.id));
    return countedEntries(entries, sources).filter(e => ids.has(e.source_id));
  }, [entries, sources, filteredSources]);
  const monthlyTotals = useMemo(() => monthlyTonnes(filteredEntries), [filteredEntries]);

  const monthlyTargets = useMemo(() => {
    const arr = Array(12).fill(0);
    targets
      .filter(t => scopeFilter === "all" ? t.scope === null : t.scope === Number(scopeFilter))
      .forEach(t => { arr[t.month - 1] = t.target_tco2e; });
    return arr;
  }, [targets, scopeFilter]);

  const chartData = MONTH_LABELS.map((m, i) => ({
    month: m,
    Realizado: Number(monthlyTotals[i].toFixed(3)),
    Meta: Number(monthlyTargets[i].toFixed(3)),
  }));

  // Coverage: % of (source × period) cells filled
  const filledOf = (s: EmissionSource) => filteredEntries.filter(e => e.source_id === s.id && e.period_type === frequencyType(s)).length;
  const totalCells = filteredSources.reduce((acc, s) => acc + periodCount(frequencyType(s)), 0);
  const filledCells = filteredSources.reduce((acc, s) => acc + filledOf(s), 0);
  const coverage = totalCells <= 0 ? 0 : Math.round((filledCells / totalCells) * 100);

  const overBudget = chartData.filter(d => d.Meta > 0 && d.Realizado > d.Meta);
  const draftCount = filteredEntries.filter(e => e.status === "draft").length;
  const reviewCount = filteredEntries.filter(e => e.status === "review").length;
  const closedCount = filteredEntries.filter(e => e.status === "closed").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <Label htmlFor="monitoring-year" className="text-xs text-muted-foreground">Ano</Label>
          <Select value={String(year)} onValueChange={v => onYearChange(Number(v))}>
            <SelectTrigger id="monitoring-year" className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              {years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="monitoring-scope" className="text-xs text-muted-foreground">Escopo</Label>
          <Select value={scopeFilter} onValueChange={v => setScopeFilter(v as typeof scopeFilter)}>
            <SelectTrigger id="monitoring-scope" className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="1">Escopo 1</SelectItem>
              <SelectItem value="2">Escopo 2</SelectItem>
              <SelectItem value="3">Escopo 3</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Calendar className="h-4 w-4 text-primary" />Cobertura</CardTitle></CardHeader>
          <CardContent>
            <div className="text-2xl font-display font-bold">{coverage}%</div>
            <Progress value={coverage} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-1">{filledCells} de {totalCells} períodos</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Clock className="h-4 w-4 text-amber-500" />Em rascunho</CardTitle></CardHeader>
          <CardContent>
            <div className="text-2xl font-display font-bold">{draftCount}</div>
            <p className="text-xs text-muted-foreground mt-1">{reviewCount} em revisão</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-primary" />Fechados</CardTitle></CardHeader>
          <CardContent>
            <div className="text-2xl font-display font-bold">{closedCount}</div>
            <p className="text-xs text-muted-foreground mt-1">lançamentos travados</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-destructive" />Meses acima da meta</CardTitle></CardHeader>
          <CardContent>
            <div className="text-2xl font-display font-bold">{overBudget.length}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {overBudget.length > 0 ? overBudget.map(o => o.month).join(", ") : monthlyTargets.some(t => t > 0) ? "dentro do orçamento" : "sem metas cadastradas"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-display">Emissões mensais (tCO₂e) — realizado vs. meta</CardTitle>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(value: number) => `${value.toLocaleString("pt-BR")} tCO₂e`} />
              <Legend />
              <Bar dataKey="Realizado" fill="hsl(var(--primary))" />
              <Bar dataKey="Meta" fill="hsl(var(--muted-foreground))" opacity={0.4} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-display">Status por fonte</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {filteredSources.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhuma fonte cadastrada para este escopo.</p>
          )}
          {filteredSources.map(s => {
            const expected = periodCount(frequencyType(s));
            const filled = filledOf(s);
            const pct = Math.round((filled / expected) * 100);
            return (
              <div key={s.id} className="flex items-center gap-3 text-sm border-b border-border pb-2 last:border-0">
                <Badge variant="outline" className="shrink-0">E{s.scope}</Badge>
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">{s.source}</div>
                  <div className="text-xs text-muted-foreground">{s.monitoringFrequency ?? "anual"} · {filled}/{expected}</div>
                </div>
                <Progress value={pct} className="w-24" />
                <span className="text-xs w-10 text-right">{pct}%</span>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <MoMYoYCharts year={year} sources={sources} entries={entries} previousEntries={previousEntries} />
    </div>
  );
}
