import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmissionSource, getScopeTotal, YEARS } from "@/data/ghgData";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

interface Props {
  sources: EmissionSource[];
}

export default function EmissionsChart({ sources }: Props) {
  const data = YEARS.map(year => ({
    year: year.toString(),
    "Escopo 1": getScopeTotal(sources, 1, year),
    "Escopo 2": getScopeTotal(sources, 2, year),
    "Escopo 3": getScopeTotal(sources, 3, year),
  }));

  return (
    <Card className="animate-fade-in" style={{ animationDelay: "200ms" }}>
      <CardHeader>
        <CardTitle className="font-display">Comparativo de Emissões — 3 Anos</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[350px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} barCategoryGap="20%">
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
  );
}
