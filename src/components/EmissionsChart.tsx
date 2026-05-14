import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmissionSource, getScopeTotal, getBiomassTotal, YEARS } from "@/data/ghgData";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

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

export default function EmissionsChart({ sources, years, selectedYear }: Props) {
  const yearList = (years && years.length > 0 ? [...years] : [...YEARS]).sort((a, b) => a - b);
  const barData = yearList.map(year => ({
    year: year.toString(),
    "Escopo 1": getScopeTotal(sources, 1, year),
    "Escopo 2": getScopeTotal(sources, 2, year),
    "Escopo 3": getScopeTotal(sources, 3, year),
    "Biomassa": getBiomassTotal(sources, year),
  }));

  const currentYear = selectedYear ?? yearList[yearList.length - 1];
  const pieData = [
    { name: "Escopo 1", value: getScopeTotal(sources, 1, currentYear) },
    { name: "Escopo 2", value: getScopeTotal(sources, 2, currentYear) },
    { name: "Escopo 3", value: getScopeTotal(sources, 3, currentYear) },
  ].filter(d => d.value > 0);

  // Scope 3 breakdown by category
  const scope3Sources = sources.filter(s => s.scope === 3 && !s.isBiomass);
  const scope3ByCategory = scope3Sources.reduce((acc, s) => {
    const key = s.categoryId;
    acc[key] = (acc[key] || 0) + (s.years[currentYear]?.emission || 0);
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="animate-fade-in" style={{ animationDelay: "200ms" }}>
        <CardHeader>
          <CardTitle className="font-display text-base">Comparativo de Emissões — 3 Anos</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} barCategoryGap="20%">
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="year" tick={{ fontSize: 13 }} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={v => v.toLocaleString("pt-BR")} />
                <Tooltip
                  formatter={(value: number) => [`${value.toLocaleString("pt-BR")} tCO₂e`]}
                  contentStyle={{ borderRadius: "0.75rem", border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}
                />
                <Legend />
                <Bar dataKey="Escopo 1" fill="hsl(var(--scope1))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Escopo 2" fill="hsl(var(--scope2))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Escopo 3" fill="hsl(var(--scope3))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="animate-fade-in" style={{ animationDelay: "300ms" }}>
        <CardHeader>
          <CardTitle className="font-display text-base">Distribuição por Escopo ({currentYear})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  dataKey="value"
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                >
                  {pieData.map((_, index) => (
                    <Cell key={index} fill={SCOPE_COLORS[index]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => [`${value.toLocaleString("pt-BR")} tCO₂e`]} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
