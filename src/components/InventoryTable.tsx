import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { EmissionSource, SCOPE_LABELS, YEARS, getVariation } from "@/data/ghgData";

interface Props {
  sources: EmissionSource[];
}

const scopeBadgeClass: Record<number, string> = {
  1: "bg-scope1/15 text-scope1 border-scope1/30",
  2: "bg-scope2/15 text-scope2 border-scope2/30",
  3: "bg-scope3/15 text-scope3 border-scope3/30",
};

export default function InventoryTable({ sources }: Props) {
  const grouped = [1, 2, 3].map(scope => ({
    scope,
    label: SCOPE_LABELS[scope],
    items: sources.filter(s => s.scope === scope),
  }));

  return (
    <Card className="animate-fade-in" style={{ animationDelay: "300ms" }}>
      <CardHeader>
        <CardTitle className="font-display">Inventário de Emissões GEE — Protocolo GHG</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Escopo</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead>Fonte</TableHead>
              {YEARS.map(y => (
                <TableHead key={y} className="text-right">{y} (tCO₂e)</TableHead>
              ))}
              <TableHead className="text-right">Variação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {grouped.map(group => (
              group.items.map((item, idx) => {
                const variation = getVariation(item.years[YEARS[2]], item.years[YEARS[0]]);
                return (
                  <TableRow key={item.id}>
                    {idx === 0 && (
                      <TableCell rowSpan={group.items.length} className="align-top font-medium">
                        <Badge variant="outline" className={scopeBadgeClass[group.scope]}>
                          Escopo {group.scope}
                        </Badge>
                      </TableCell>
                    )}
                    <TableCell className="text-sm">{item.category}</TableCell>
                    <TableCell className="text-sm">{item.source}</TableCell>
                    {YEARS.map(y => (
                      <TableCell key={y} className="text-right tabular-nums">{item.years[y]?.toLocaleString("pt-BR")}</TableCell>
                    ))}
                    <TableCell className={`text-right text-sm font-medium ${variation < 0 ? "text-primary" : variation > 0 ? "text-destructive" : ""}`}>
                      {variation < 0 ? "↓" : variation > 0 ? "↑" : "–"} {Math.abs(variation).toFixed(1)}%
                    </TableCell>
                  </TableRow>
                );
              })
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
