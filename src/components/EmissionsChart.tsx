import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmissionSource, getScopeTotal, getBiomassTotal, YEARS } from "@/data/ghgData";
import { scope2YearTotals } from "@/lib/scope2";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, PieChart, Pie, Cell, LabelList,
} from "recharts";

interface Props {
  sources: EmissionSource[];
  years?: number[];
  selectedYear?: number;
}

const SCOPE_COLORS = [
  "hsl(var(--scope1))",
  "hsl(var(--scope2))",
  "hsl(var(--scope3))",
];
const BIOMASS_COLOR = "hsl(var(--primary))";

const tooltipStyle = {
  borderRadius: "0.75rem",
  border: "1px solid hsl(var(--border))",
  background: "hsl(var(--card))",
  boxShadow: "0 8px 24px -10px hsl(var(--foreground) / 0.15)",
  fontSize: 12,
};

function fmt(v: number) {
  return v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}

export default function EmissionsChart({ sources, years, selectedYear }: Props) {
  const yearList = (years && years.length > 0 ? [...years] : [...YEARS]).sort((a, b) => a - b);
  const barData = yearList.map(year => ({
    year: year.toString(),
    "Escopo 1": getScopeTotal(sources, 1, year),
    "Escopo 2 (localização)": getScopeTotal(sources, 2, year),
    "Escopo 2 (mercado)": scope2YearTotals(sources, year).marketBased,
    "Escopo 3": getScopeTotal(sources, 3, year),
    "Biomassa": getBiomassTotal(sources, year),
  }));

  const currentYear = selectedYear ?? yearList[yearList.length - 1];
  const biomassNow = getBiomassTotal(sources, currentYear);

  const pieData = [
    { name: "Escopo 1", color: SCOPE_COLORS[0], value: getScopeTotal(sources, 1, currentYear) },
    { name: "Escopo 2 (localização)", color: SCOPE_COLORS[1], value: getScopeTotal(sources, 2, currentYear) },
    { name: "Escopo 3", color: SCOPE_COLORS[2], value: getScopeTotal(sources, 3, currentYear) },
  ].filter(d => d.value > 0);

  const totalPie = pieData.reduce((s, d) => s + d.value, 0);
  const showBiomassBar = barData.some(d => d.Biomassa > 0);
  const showMarketBar = barData.some(d => d["Escopo 2 (mercado)"] !== null);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="animate-fade-in shadow-sm" style={{ animationDelay: "200ms" }}>
        <CardHeader className="pb-2">
          <CardTitle className="font-display text-base">Comparativo de Emissões por Ano</CardTitle>
          <p className="text-xs text-muted-foreground">tCO₂e por escopo; os dois métodos do Escopo 2 não se somam {showBiomassBar && "· biomassa exibida separadamente"}</p>
        </CardHeader>
        <CardContent>
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} barCategoryGap="22%" margin={{ top: 16, right: 12, left: 0, bottom: 4 }}>
                <defs>
                  <linearGradient id="grad-s1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--scope1))" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="hsl(var(--scope1))" stopOpacity={0.65} />
                  </linearGradient>
                  <linearGradient id="grad-s2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--scope2))" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="hsl(var(--scope2))" stopOpacity={0.65} />
                  </linearGradient>
                  <linearGradient id="grad-s3" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--scope3))" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="hsl(var(--scope3))" stopOpacity={0.65} />
                  </linearGradient>
                  <linearGradient id="grad-bio" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={BIOMASS_COLOR} stopOpacity={0.85} />
                    <stop offset="100%" stopColor={BIOMASS_COLOR} stopOpacity={0.45} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} axisLine={{ stroke: "hsl(var(--border))" }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={v => v.toLocaleString("pt-BR")} axisLine={false} tickLine={false} width={60} />
                <Tooltip
                  cursor={{ fill: "hsl(var(--muted) / 0.4)" }}
                  formatter={(value: number, name: string) => [`${fmt(value)} tCO₂e`, name]}
                  contentStyle={tooltipStyle}
                />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} iconType="circle" />
                <Bar dataKey="Escopo 1" fill="url(#grad-s1)" radius={[6, 6, 0, 0]} maxBarSize={42} />
                <Bar dataKey="Escopo 2 (localização)" fill="url(#grad-s2)" radius={[6, 6, 0, 0]} maxBarSize={42} />
                {showMarketBar && <Bar dataKey="Escopo 2 (mercado)" fill="hsl(var(--primary))" fillOpacity={0.75} radius={[6, 6, 0, 0]} maxBarSize={42} />}
                <Bar dataKey="Escopo 3" fill="url(#grad-s3)" radius={[6, 6, 0, 0]} maxBarSize={42} />
                {showBiomassBar && (
                  <Bar dataKey="Biomassa" fill="url(#grad-bio)" radius={[6, 6, 0, 0]} maxBarSize={42} />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="animate-fade-in shadow-sm" style={{ animationDelay: "300ms" }}>
        <CardHeader className="pb-2">
          <CardTitle className="font-display text-base">Distribuição por Escopo — {currentYear}</CardTitle>
          <p className="text-xs text-muted-foreground">Participação relativa de cada escopo no total {biomassNow > 0 && `· biomassa: ${fmt(biomassNow)} tCO₂e (separado)`}</p>
        </CardHeader>
        <CardContent>
          {pieData.length === 0 ? <p className="flex h-[320px] items-center justify-center text-sm text-muted-foreground">Sem emissões lançadas em {currentYear}.</p> : <div className="h-[320px] relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={108}
                  paddingAngle={2}
                  dataKey="value"
                  stroke="hsl(var(--card))"
                  strokeWidth={3}
                >
                  {pieData.map(slice => (
                    <Cell key={slice.name} fill={slice.color} />
                  ))}
                  <LabelList
                    dataKey="value"
                    position="outside"
                    formatter={(v: number) => `${((v / totalPie) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`}
                    style={{ fontSize: 11, fill: "hsl(var(--foreground))", fontWeight: 600 }}
                  />
                </Pie>
                <Tooltip
                  formatter={(value: number, name: string) => [`${fmt(value)} tCO₂e (${((value / totalPie) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%)`, name]}
                  contentStyle={tooltipStyle}
                />
                <Legend
                  verticalAlign="bottom"
                  iconType="circle"
                  wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none" style={{ marginTop: -28 }}>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Total</span>
              <span className="text-xl font-display font-bold">{fmt(totalPie)}</span>
              <span className="text-[10px] text-muted-foreground">tCO₂e</span>
            </div>
          </div>}
        </CardContent>
      </Card>
    </div>
  );
}
