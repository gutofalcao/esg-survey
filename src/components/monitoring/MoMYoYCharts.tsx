import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TrendingDown, TrendingUp, Minus, CalendarRange } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useOrganization } from "@/contexts/OrganizationContext";
import { EmissionSource } from "@/data/ghgData";
import { MONTH_LABELS, PeriodEntry } from "@/hooks/usePeriodMonitoring";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
  LineChart, ReferenceDot,
} from "recharts";

interface Props {
  year: number;
  sources: EmissionSource[];
  entries: PeriodEntry[];
}

function distributeEntry(e: PeriodEntry, arr: number[]) {
  const t = e.emission_kgco2e / 1000;
  if (e.period_type === "monthly") arr[e.period_index - 1] += t;
  else if (e.period_type === "quarterly") {
    const start = (e.period_index - 1) * 3;
    for (let i = 0; i < 3; i++) arr[start + i] += t / 3;
  } else {
    for (let i = 0; i < 12; i++) arr[i] += t / 12;
  }
}

function buildMonthly(entries: PeriodEntry[], sourceIds: Set<string>) {
  const arr = Array(12).fill(0);
  entries.filter(e => sourceIds.has(e.source_id)).forEach(e => distributeEntry(e, arr));
  return arr;
}

function pctChange(curr: number, prev: number) {
  if (prev === 0 && curr === 0) return 0;
  if (prev === 0) return 100;
  return ((curr - prev) / Math.abs(prev)) * 100;
}

function TrendBadge({ value }: { value: number }) {
  const Icon = value > 0.5 ? TrendingUp : value < -0.5 ? TrendingDown : Minus;
  const cls = value > 0.5
    ? "bg-destructive/10 text-destructive border-destructive/20"
    : value < -0.5
      ? "bg-primary/10 text-primary border-primary/20"
      : "bg-muted text-muted-foreground";
  return (
    <Badge variant="outline" className={cls}>
      <Icon className="h-3 w-3 mr-1" />
      {value > 0 ? "+" : ""}{value.toFixed(1)}%
    </Badge>
  );
}

export default function MoMYoYCharts({ year, sources, entries }: Props) {
  const { currentOrgId } = useOrganization();
  const [prevYearEntries, setPrevYearEntries] = useState<PeriodEntry[]>([]);
  const [scopeFilter, setScopeFilter] = useState<"all" | "1" | "2" | "3">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [decimals, setDecimals] = useState<number>(2);
  const [useThousands, setUseThousands] = useState<boolean>(true);

  const formatTco2e = (v: number) => {
    const formatter = new Intl.NumberFormat("pt-BR", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      useGrouping: useThousands,
    });
    return `${formatter.format(v)} tCO₂e`;
  };

  useEffect(() => {
    if (!currentOrgId) { setPrevYearEntries([]); return; }
    (async () => {
      const { data } = await (supabase as any)
        .from("period_entries")
        .select("*")
        .eq("organization_id", currentOrgId)
        .eq("year", year - 1);
      setPrevYearEntries((data || []) as PeriodEntry[]);
    })();
  }, [currentOrgId, year]);

  // Reset category if scope filter excludes it
  useEffect(() => { setCategoryFilter("all"); }, [scopeFilter]);

  const availableCategories = useMemo(() => {
    const inScope = scopeFilter === "all" ? sources : sources.filter(s => s.scope === Number(scopeFilter));
    const set = new Map<string, string>();
    inScope.forEach(s => { if (!set.has(s.categoryId)) set.set(s.categoryId, s.categoryId); });
    return Array.from(set.keys()).sort();
  }, [sources, scopeFilter]);

  const scopesToShow = scopeFilter === "all" ? ([1, 2, 3] as const) : ([Number(scopeFilter)] as const);

  const filteredSources = useMemo(() => {
    return sources.filter(s =>
      (scopeFilter === "all" || s.scope === Number(scopeFilter)) &&
      (categoryFilter === "all" || s.categoryId === categoryFilter)
    );
  }, [sources, scopeFilter, categoryFilter]);

  // YTD: months 0..lastFilledIdx of current year vs same months of previous year
  const ytd = useMemo(() => {
    const ids = new Set(filteredSources.map(s => s.id));
    const curr = buildMonthly(entries, ids);
    const prev = buildMonthly(prevYearEntries, ids);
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
    if (lastIdx < 0) return { totalCurr: 0, totalPrev: 0, change: 0, lastIdx: -1, sparkData, currentValue: 0 };
    const totalCurr = cumCurr[lastIdx];
    const totalPrev = cumPrev[lastIdx];
    return { totalCurr, totalPrev, change: pctChange(totalCurr, totalPrev), lastIdx, sparkData, currentValue: cumCurr[lastIdx] };
  }, [entries, prevYearEntries, filteredSources, year]);

  const perScope = useMemo(() => {
    return scopesToShow.map(scope => {
      const ids = new Set(filteredSources.filter(s => s.scope === scope).map(s => s.id));
      const curr = buildMonthly(entries, ids);
      const prev = buildMonthly(prevYearEntries, ids);

      const data = MONTH_LABELS.map((m, i) => {
        const mom = i === 0 ? 0 : pctChange(curr[i], curr[i - 1]);
        const yoy = pctChange(curr[i], prev[i]);
        return {
          month: m,
          [`${year}`]: Number(curr[i].toFixed(3)),
          [`${year - 1}`]: Number(prev[i].toFixed(3)),
          MoM: Number(mom.toFixed(1)),
          YoY: Number(yoy.toFixed(1)),
        };
      });

      const totalCurr = curr.reduce((a, b) => a + b, 0);
      const totalPrev = prev.reduce((a, b) => a + b, 0);
      const yoyTotal = pctChange(totalCurr, totalPrev);

      const filledMonths = curr.map((v, i) => ({ v, i })).filter(x => x.v > 0);
      const lastIdx = filledMonths.length ? filledMonths[filledMonths.length - 1].i : -1;
      const momLast = lastIdx > 0 ? pctChange(curr[lastIdx], curr[lastIdx - 1]) : 0;

      return { scope, data, totalCurr, totalPrev, yoyTotal, momLast, lastIdx };
    });
  }, [entries, prevYearEntries, filteredSources, year, scopesToShow]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="text-xs text-muted-foreground">Escopo (MoM/YoY)</label>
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
        <div>
          <label className="text-xs text-muted-foreground">Categoria</label>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              {availableCategories.map(c => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Casas decimais (YTD)</label>
          <Select value={String(decimals)} onValueChange={v => setDecimals(Number(v))}>
            <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[0, 1, 2, 3, 4].map(n => (
                <SelectItem key={n} value={String(n)}>{n} casas</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Separador milhar</label>
          <Select value={useThousands ? "yes" : "no"} onValueChange={v => setUseThousands(v === "yes")}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="yes">1.234,56</SelectItem>
              <SelectItem value="no">1234,56</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <CalendarRange className="h-4 w-4 text-primary" />
            YTD (acumulado até {ytd.lastIdx >= 0 ? MONTH_LABELS[ytd.lastIdx] : "—"})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <div className="text-2xl font-display font-bold">
                {formatTco2e(ytd.totalCurr)} <span className="text-xs text-muted-foreground font-normal">({year})</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {year - 1} mesmo período: {ytd.totalPrev.toFixed(2)} tCO₂e
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Variação YTD:</span>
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
                      : [`${v.toFixed(2)} tCO₂e`, `${name}`]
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
                <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">YoY <TrendBadge value={p.yoyTotal} /></span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-display font-bold">{p.totalCurr.toFixed(2)} <span className="text-xs text-muted-foreground font-normal">tCO₂e ({year})</span></div>
              <p className="text-xs text-muted-foreground mt-1">
                {year - 1}: {p.totalPrev.toFixed(2)} tCO₂e
              </p>
              <div className="mt-2 flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">MoM último mês:</span>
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
              Escopo {p.scope} — MoM e YoY (tCO₂e)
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
                    name === "MoM" || name === "YoY"
                      ? [`${value.toFixed(1)}%`, name]
                      : [`${value.toFixed(3)} tCO₂e`, name]
                  }
                />
                <Legend />
                <Bar yAxisId="left" dataKey={`${year - 1}`} fill="hsl(var(--muted-foreground))" opacity={0.4} />
                <Bar yAxisId="left" dataKey={`${year}`} fill={`hsl(var(--scope${p.scope}))`} />
                <Line yAxisId="right" type="monotone" dataKey="MoM" stroke="hsl(var(--accent-foreground))" strokeWidth={2} dot={{ r: 3 }} />
                <Line yAxisId="right" type="monotone" dataKey="YoY" stroke="hsl(var(--destructive))" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
