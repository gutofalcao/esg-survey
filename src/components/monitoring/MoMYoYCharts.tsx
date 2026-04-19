import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useOrganization } from "@/contexts/OrganizationContext";
import { EmissionSource } from "@/data/ghgData";
import { MONTH_LABELS, PeriodEntry } from "@/hooks/usePeriodMonitoring";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from "recharts";

interface Props {
  year: number;
  sources: EmissionSource[];
  entries: PeriodEntry[]; // current year entries (already loaded)
}

// Distribute an entry across 12 months (in tCO2e)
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
  const tone = value > 0.5 ? "destructive" : value < -0.5 ? "default" : "secondary";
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

  const scopes = [1, 2, 3] as const;

  const perScope = useMemo(() => {
    return scopes.map(scope => {
      const ids = new Set(sources.filter(s => s.scope === scope).map(s => s.id));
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
  }, [entries, prevYearEntries, sources, year]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        {perScope.map(p => (
          <Card key={p.scope}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center justify-between">
                <span>Escopo {p.scope}</span>
                <Badge variant="outline">YoY <TrendBadge value={p.yoyTotal} /></Badge>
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
