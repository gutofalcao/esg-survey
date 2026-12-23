import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmissionSource, getScopeTotal, getTotalEmissions, YEARS as DEFAULT_YEARS } from "@/data/ghgData";
import { hasYearData } from "@/lib/inventoryYears";
import { percentChange } from "@/lib/periodMath";
import { productionTonnes } from "@/lib/targetProgress";
import type { ProductionRecord } from "@/hooks/useProductionData";
import { TrendingDown, TrendingUp, Minus, Activity, BarChart3 } from "lucide-react";
import { scope2YearTotals } from "@/lib/scope2";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from "recharts";

interface Props {
  sources: EmissionSource[];
  production: ProductionRecord[];
  years?: number[];
}

function fmt(n: number) {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
}

const fmtPct = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

function getIntensity(emission: number | null, volume: number): number | null {
  if (emission === null || !volume || volume === 0) return null;
  return emission / volume;
}

function TrendIcon({ variation }: { variation: number }) {
  if (variation < -1) return <TrendingDown className="h-4 w-4 text-primary" />;
  if (variation > 1) return <TrendingUp className="h-4 w-4 text-destructive" />;
  return <Minus className="h-4 w-4 text-muted-foreground" />;
}

export default function IntensityDashboard({ sources, production, years }: Props) {
  const YEARS = years && years.length > 0 ? [...years].sort((a, b) => a - b) : DEFAULT_YEARS;
  const productionByYear = Object.fromEntries(YEARS.map(year => [year, productionTonnes(production, year) ?? 0]));
  const hasProduction = YEARS.some(yr => productionByYear[yr] && productionByYear[yr] > 0);

  if (!hasProduction) {
    return (
      <Card className="animate-fade-in border-dashed">
        <CardContent className="py-10 text-center space-y-2">
          <Activity className="h-8 w-8 text-muted-foreground mx-auto" />
          <p className="text-sm text-muted-foreground">
            Cadastre os dados de produção na aba <strong>"Desempenho"</strong> para visualizar os indicadores de intensidade.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Os cartões usam o último ano que tem inventário e produção; um ano em aberto não vira queda de 100%.
  const complete = YEARS.filter(year => hasYearData(sources, year) && productionByYear[year] > 0);
  const latestYear = complete[complete.length - 1] ?? YEARS[YEARS.length - 1];
  const prevYear = complete.length > 1 ? complete[complete.length - 2] : null;
  const previous = (total: (year: number) => number) => prevYear === null ? null : total(prevYear);

  // Compute intensity per scope and total
  const scopes = [1, 2, 3] as const;
  const scopeLabels = { 1: "Escopo 1", 2: "Escopo 2 (localização)", 3: "Escopo 3" };

  const intensityData = YEARS.map(yr => {
    const vol = productionByYear[yr] || 0;
    const filled = hasYearData(sources, yr);
    const total = filled ? getTotalEmissions(sources, yr) : null;
    const entry: Record<string, string | number | null> = {
      year: String(yr),
      "Produção (t)": vol || null,
      "Emissão Total — localização (tCO₂e)": total,
      "Intensidade Total": getIntensity(total, vol),
    };
    scopes.forEach(s => {
      entry[`Intensidade E${s}`] = getIntensity(filled ? getScopeTotal(sources, s, yr) : null, vol);
    });
    entry["Intensidade E2 (mercado)"] = getIntensity(scope2YearTotals(sources, yr).marketBased, vol);
    return entry;
  });

  // Cards for latest year
  const cards = [
    { label: "Total (localização)", emission: getTotalEmissions(sources, latestYear), prevEmission: previous(year => getTotalEmissions(sources, year)) },
    ...scopes.map(s => ({
      label: scopeLabels[s],
      emission: getScopeTotal(sources, s, latestYear),
      prevEmission: previous(year => getScopeTotal(sources, s, year)),
    })),
  ];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(card => {
          const latestVol = productionByYear[latestYear] || 0;
          const prevVol = prevYear === null ? 0 : productionByYear[prevYear];
          const intensityNow = getIntensity(card.emission, latestVol);
          const intensityPrev = getIntensity(card.prevEmission, prevVol);

          const absVariation = card.prevEmission === null ? null : percentChange(card.emission, card.prevEmission);
          const intVariation = intensityNow !== null && intensityPrev !== null
            ? percentChange(intensityNow, intensityPrev) : null;

          return (
            <Card key={card.label} className="animate-fade-in">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{card.label} · {latestYear}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-2xl font-bold font-display">
                  {intensityNow !== null ? fmt(intensityNow) : "—"}
                  <span className="text-xs font-normal text-muted-foreground ml-1">tCO₂e/t</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  {intVariation !== null && (
                    <>
                      <TrendIcon variation={intVariation} />
                      <span className={intVariation < -1 ? "text-primary" : intVariation > 1 ? "text-destructive" : "text-muted-foreground"}>
                        {intVariation > 0 ? "+" : ""}{fmtPct(intVariation)}% vs. {prevYear}
                      </span>
                    </>
                  )}
                </div>
                <div className="text-xs text-muted-foreground border-t pt-2 space-y-0.5">
                  <div>Absoluto: {fmt(card.emission)} tCO₂e {absVariation !== null && `(${absVariation > 0 ? "+" : ""}${fmtPct(absVariation)}%)`}</div>
                  <div>Produção: {latestVol.toLocaleString("pt-BR")} t</div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="animate-fade-in">
          <CardHeader>
            <CardTitle className="font-display text-base flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Emissão Absoluta vs Produção
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Mostra como a variação de demanda/produção mascara o desempenho real de emissões
            </p>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={intensityData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="year" tick={{ fontSize: 13 }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11 }} tickFormatter={v => v.toLocaleString("pt-BR")} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} tickFormatter={v => v.toLocaleString("pt-BR")} />
                  <Tooltip
                    formatter={(value: number, name: string) => [
                      value?.toLocaleString("pt-BR", { maximumFractionDigits: 2 }),
                      name,
                    ]}
                    contentStyle={{ borderRadius: "0.75rem", border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}
                  />
                  <Legend />
                  <Bar yAxisId="left" dataKey="Emissão Total — localização (tCO₂e)" fill="hsl(var(--scope1))" radius={[4, 4, 0, 0]} />
                  <Bar yAxisId="right" dataKey="Produção (t)" fill="hsl(var(--scope2))" radius={[4, 4, 0, 0]} opacity={0.6} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="animate-fade-in">
          <CardHeader>
            <CardTitle className="font-display text-base flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              Intensidade de Emissões (tCO₂e/t produzida)
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              O indicador real de desempenho — independente de flutuações de demanda
            </p>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={intensityData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="year" tick={{ fontSize: 13 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={v => v.toLocaleString("pt-BR", { maximumFractionDigits: 4 })} />
                  <Tooltip
                    formatter={(value: number, name: string) => [
                      value?.toLocaleString("pt-BR", { maximumFractionDigits: 4 }),
                      name,
                    ]}
                    contentStyle={{ borderRadius: "0.75rem", border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="Intensidade Total" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="Intensidade E1" stroke="hsl(var(--scope1))" strokeWidth={1.5} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="Intensidade E2 (mercado)" name="Escopo 2 (mercado)" stroke="hsl(var(--primary))" strokeWidth={1.5} strokeDasharray="5 4" dot={{ r: 3 }} connectNulls={false} />
                  <Line type="monotone" dataKey="Intensidade E2" name="Escopo 2 (localização)" stroke="hsl(var(--scope2))" strokeWidth={1.5} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="Intensidade E3" stroke="hsl(var(--scope3))" strokeWidth={1.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
