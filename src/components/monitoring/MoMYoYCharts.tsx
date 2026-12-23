import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TrendingDown, TrendingUp, Minus, CalendarRange } from "lucide-react";
import { Label } from "@/components/ui/label";
import { getCategoryLabel, type EmissionSource } from "@/data/ghgData";
import { MONTH_LABELS, type PeriodEntry } from "@/hooks/usePeriodMonitoring";
import { countedEntries, monthlyTonnes, percentChange } from "@/lib/periodMath";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
  LineChart, ReferenceDot,
} from "recharts";

interface Props {
  year: number;
  sources: EmissionSource[];
  entries: PeriodEntry[];
  previousEntries: PeriodEntry[];
}

const fmt = (value: number, digits = 2) => value.toLocaleString("pt-BR", { maximumFractionDigits: digits });

function TrendBadge({ value }: { value: number | null }) {
  if (value === null) return <Badge variant="outline" className="bg-muted text-muted-foreground">sem base</Badge>;
  const Icon = value > 0.5 ? TrendingUp : value < -0.5 ? TrendingDown : Minus;
  const cls = value > 0.5
    ? "bg-destructive/10 text-destructive border-destructive/20"
    : value < -0.5
      ? "bg-primary/10 text-primary border-primary/20"
      : "bg-muted text-muted-foreground";
  return (
    <Badge variant="outline" className={cls}>
      <Icon className="h-3 w-3 mr-1" />
      {value > 0 ? "+" : ""}{fmt(value, 1)}%
    </Badge>
  );
}

export default function MoMYoYCharts({ year, sources, entries, previousEntries }: Props) {
  const [scopeFilter, setScopeFilter] = useState<"all" | "1" | "2" | "3">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const formatTco2e = (v: number) => `${fmt(v)} tCO₂e`;
  const current = useMemo(() => countedEntries(entries, sources), [entries, sources]);
  const previous = useMemo(() => countedEntries(previousEntries, sources), [previousEntries, sources]);

  const availableCategories = useMemo(() => {
    const inScope = scopeFilter === "all" ? sources : sources.filter(s => s.scope === Number(scopeFilter));
    const labels = new Map(inScope.map(s => [`${s.scope}|${s.categoryId}`, `E${s.scope} · ${getCategoryLabel(s.scope, s.categoryId)}`]));
    return [...labels].sort((a, b) => a[1].localeCompare(b[1], "pt-BR", { numeric: true }));
  }, [sources, scopeFilter]);

  const scopesToShow = useMemo(() => scopeFilter === "all" ? [1, 2, 3] : [Number(scopeFilter)], [scopeFilter]);

  const filteredSources = useMemo(() => {
    return sources.filter(s =>
      (scopeFilter === "all" || s.scope === Number(scopeFilter)) &&
      (categoryFilter === "all" || `${s.scope}|${s.categoryId}` === categoryFilter)
    );
  }, [sources, scopeFilter, categoryFilter]);

  // YTD: months 0..lastFilledIdx of current year vs same months of previous year
  const ytd = useMemo(() => {
    const ids = new Set(filteredSources.map(s => s.id));
    const curr = monthlyTonnes(current.filter(e => ids.has(e.source_id)));
    const prev = monthlyTonnes(previous.filter(e => ids.has(e.source_id)));
    const lastIdx = (() => {
      for (let i = 11; i >= 0; i--) if (curr[i] > 0) return i;
      return -1;
    })();
    // cumulative arrays for sparkline (full 12 months)
    const cumCurr: number[] = [];
    const cumPrev: number[] = [];
    let accC = 0, accP = 0;
    for (let i = 0; i < 12; i++) {
      accC += curr[i]; accP += prev[i];
      cumCurr.push(accC); cumPrev.push(accP);
    }
    const sparkData = MONTH_LABELS.map((m, i) => ({
      month: m,
      [`${year}`]: i <= (lastIdx < 0 ? -1 : lastIdx) ? Number(cumCurr[i].toFixed(3)) : null,
      [`${year - 1}`]: Number(cumPrev[i].toFixed(3)),
    }));
    if (lastIdx < 0) return { totalCurr: 0, totalPrev: 0, change: null, lastIdx: -1, sparkData, currentValue: 0 };
    const totalCurr = cumCurr[lastIdx];
    const totalPrev = cumPrev[lastIdx];
    return { totalCurr, totalPrev, change: percentChange(totalCurr, totalPrev), lastIdx, sparkData, currentValue: cumCurr[lastIdx] };
  }, [current, previous, filteredSources, year]);

  const perScope = useMemo(() => {
    return scopesToShow.map(scope => {
      const ids = new Set(filteredSources.filter(s => s.scope === scope).map(s => s.id));
      const curr = monthlyTonnes(current.filter(e => ids.has(e.source_id)));
      const prev = monthlyTonnes(previous.filter(e => ids.has(e.source_id)));

      const data = MONTH_LABELS.map((m, i) => {
        const mom = i === 0 ? null : percentChange(curr[i], curr[i - 1]);
        const yoy = percentChange(curr[i], prev[i]);
        return {
          month: m,
          [`${year}`]: Number(curr[i].toFixed(3)),
          [`${year - 1}`]: Number(prev[i].toFixed(3)),
          "Mês anterior": curr[i] > 0 && mom !== null ? Number(mom.toFixed(1)) : null,
          "Ano anterior": curr[i] > 0 && yoy !== null ? Number(yoy.toFixed(1)) : null,
        };
      });

      // Compara só os meses já lançados: no meio do ano, o ano anterior completo pareceria uma grande redução.
      const lastIdx = curr.reduce((last, v, i) => v > 0 ? i : last, -1);
      const totalCurr = curr.slice(0, lastIdx + 1).reduce((a, b) => a + b, 0);
      const totalPrev = prev.slice(0, lastIdx + 1).reduce((a, b) => a + b, 0);
      const yoyTotal = lastIdx < 0 ? null : percentChange(totalCurr, totalPrev);
      const momLast = lastIdx > 0 ? percentChange(curr[lastIdx], curr[lastIdx - 1]) : null;

      return { scope, data, totalCurr, totalPrev, yoyTotal, momLast, lastIdx };
    });
  }, [current, previous, filteredSources, year, scopesToShow]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <Label htmlFor="trend-scope" className="text-xs text-muted-foreground">Escopo da comparação</Label>
          <Select value={scopeFilter} onValueChange={v => { setScopeFilter(v as typeof scopeFilter); setCategoryFilter("all"); }}>
            <SelectTrigger id="trend-scope" className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="1">Escopo 1</SelectItem>
              <SelectItem value="2">Escopo 2</SelectItem>
              <SelectItem value="3">Escopo 3</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="trend-category" className="text-xs text-muted-foreground">Categoria</Label>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger id="trend-category" className="w-72 max-w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              {availableCategories.map(([id, label]) => (
                <SelectItem key={id} value={id}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <CalendarRange className="h-4 w-4 text-primary" />
            Acumulado no ano (até {ytd.lastIdx >= 0 ? MONTH_LABELS[ytd.lastIdx] : "—"})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <div className="text-2xl font-display font-bold">
                {formatTco2e(ytd.totalCurr)} <span className="text-xs text-muted-foreground font-normal">({year})</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {year - 1} mesmo período: {formatTco2e(ytd.totalPrev)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Variação do acumulado:</span>
              <TrendBadge value={ytd.change} />
            </div>
          </div>
          <div className="h-24 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={ytd.sparkData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <XAxis dataKey="month" tick={{ fontSize: 10 }} interval={0} axisLine={false} tickLine={false} />
                <YAxis hide domain={[0, "auto"]} />
                <Tooltip
                  cursor={{ stroke: "hsl(var(--muted-foreground))", strokeWidth: 1, strokeDasharray: "2 2" }}
                  contentStyle={{
                    fontSize: 11,
                    backgroundColor: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 6,
                    color: "hsl(var(--popover-foreground))",
                  }}
                  labelStyle={{ fontWeight: 600, marginBottom: 2 }}
                  labelFormatter={(label: string) => `${label} — acumulado`}
                  formatter={(v: number | null, name: string) =>
                    v == null
                      ? ["sem dados", `${name}`]
                      : [formatTco2e(v), `${name}`]
                  }
                />
                <Line
                  type="monotone"
                  dataKey={`${year - 1}`}
                  stroke="hsl(var(--muted-foreground))"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey={`${year}`}
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                  connectNulls={false}
                />
                {ytd.lastIdx >= 0 && (
                  <ReferenceDot
                    x={MONTH_LABELS[ytd.lastIdx]}
                    y={ytd.currentValue}
                    r={5}
                    fill="hsl(var(--primary))"
                    stroke="hsl(var(--background))"
                    strokeWidth={2}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className={`grid gap-3 ${scopesToShow.length === 1 ? "" : "md:grid-cols-3"}`}>
        {perScope.map(p => (
          <Card key={p.scope}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center justify-between">
                <span>Escopo {p.scope}</span>
                <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">vs. {year - 1} <TrendBadge value={p.yoyTotal} /></span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-display font-bold">{fmt(p.totalCurr)} <span className="text-xs text-muted-foreground font-normal">tCO₂e ({year})</span></div>
              <p className="text-xs text-muted-foreground mt-1">
                {year - 1}, mesmos meses: {fmt(p.totalPrev)} tCO₂e
              </p>
              <div className="mt-2 flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">vs. mês anterior:</span>
                <TrendBadge value={p.momLast} />
                {p.lastIdx >= 0 && <span className="text-muted-foreground">({MONTH_LABELS[p.lastIdx]})</span>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {perScope.map(p => (
        <Card key={p.scope}>
          <CardHeader>
            <CardTitle className="text-base font-display">
              Escopo {p.scope} — evolução mensal (tCO₂e)
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={p.data}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 12 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} unit="%" />
                <Tooltip
                  formatter={(value: number, name: string) =>
                    name === "Mês anterior" || name === "Ano anterior"
                      ? [`${fmt(value, 1)}%`, `Variação vs. ${name.toLowerCase()}`]
                      : [formatTco2e(value), name]
                  }
                />
                <Legend />
                <Bar yAxisId="left" dataKey={`${year - 1}`} fill="hsl(var(--muted-foreground))" opacity={0.4} />
                <Bar yAxisId="left" dataKey={`${year}`} fill={`hsl(var(--scope${p.scope}))`} />
                <Line yAxisId="right" type="monotone" dataKey="Mês anterior" stroke="hsl(var(--accent-foreground))" strokeWidth={2} dot={{ r: 3 }} />
                <Line yAxisId="right" type="monotone" dataKey="Ano anterior" stroke="hsl(var(--destructive))" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
