import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Calendar, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { EmissionSource } from "@/data/ghgData";
import { MONTH_LABELS, PeriodEntry, MonthlyTarget, periodCount } from "@/hooks/usePeriodMonitoring";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import MoMYoYCharts from "./MoMYoYCharts";

interface Props {
  year: number;
  years: number[];
  onYearChange: (y: number) => void;
  sources: EmissionSource[];
  entries: PeriodEntry[];
  targets: MonthlyTarget[];
}

export default function PeriodMonitoringDashboard({ year, years, onYearChange, sources, entries, targets }: Props) {
  const [scopeFilter, setScopeFilter] = useState<"all" | "1" | "2" | "3">("all");

  const filteredSources = useMemo(
    () => scopeFilter === "all" ? sources : sources.filter(s => s.scope === Number(scopeFilter)),
    [sources, scopeFilter]
  );
  const sourceIds = new Set(filteredSources.map(s => s.id));
  const filteredEntries = entries.filter(e => sourceIds.has(e.source_id));

  // Per-month aggregates (in tCO2e) — convert quarterly/annual into months proportionally for the chart
  const monthlyTotals = useMemo(() => {
    const arr = Array(12).fill(0);
    filteredEntries.forEach(e => {
      const t = e.emission_kgco2e / 1000;
      if (e.period_type === "monthly") arr[e.period_index - 1] += t;
      else if (e.period_type === "quarterly") {
        const start = (e.period_index - 1) * 3;
        for (let i = 0; i < 3; i++) arr[start + i] += t / 3;
      } else {
        for (let i = 0; i < 12; i++) arr[i] += t / 12;
      }
    });
    return arr;
  }, [filteredEntries]);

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
  const totalCells: number = filteredSources.reduce((acc, s) => {
    const f = (s as any).monitoringFrequency ?? "anual";
    const type = f === "mensal" ? "monthly" : f === "trimestral" ? "quarterly" : "annual";
    return acc + periodCount(type as any);
  }, 0);
  const filledCells = filteredEntries.length;
  const coverage = totalCells <= 0 ? 0 : Math.round((filledCells / totalCells) * 100);

  const overBudget = chartData.filter(d => d.Meta > 0 && d.Realizado > d.Meta);
  const draftCount = filteredEntries.filter(e => e.status === "draft").length;
  const reviewCount = filteredEntries.filter(e => e.status === "review").length;
  const closedCount = filteredEntries.filter(e => e.status === "closed").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="text-xs text-muted-foreground">Ano</label>
          <Select value={String(year)} onValueChange={v => onYearChange(Number(v))}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              {years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Escopo</label>
          <Select value={scopeFilter} onValueChange={v => setScopeFilter(v as any)}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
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
              {overBudget.length > 0 ? overBudget.map(o => o.month).join(", ") : "dentro do orçamento"}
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
              <Tooltip />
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
            const f = (s as any).monitoringFrequency ?? "anual";
            const type = f === "mensal" ? "monthly" : f === "trimestral" ? "quarterly" : "annual";
            const expected: number = periodCount(type as any);
            const filled = filteredEntries.filter(e => e.source_id === s.id).length;
            const pct = expected <= 0 ? 0 : Math.round((filled / expected) * 100);
            return (
              <div key={s.id} className="flex items-center gap-3 text-sm border-b border-border pb-2 last:border-0">
                <Badge variant="outline" className="shrink-0">E{s.scope}</Badge>
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">{s.source}</div>
                  <div className="text-xs text-muted-foreground">{f} · {filled}/{expected}</div>
                </div>
                <Progress value={pct} className="w-24" />
                <span className="text-xs w-10 text-right">{pct}%</span>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <MoMYoYCharts year={year} sources={sources} entries={entries} />
    </div>
  );
}
