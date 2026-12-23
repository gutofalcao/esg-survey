import { useState } from "react";
import { Pencil } from "lucide-react";
import ConfirmDelete from "@/components/ConfirmDelete";
import SourceEditDialog from "@/components/SourceEditDialog";
import { sortedYears } from "@/components/forms/SourceFormParts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useOrganization } from "@/contexts/OrganizationContext";
import { getCategoryLabel, type EmissionSource } from "@/data/ghgData";
import { toast } from "@/hooks/use-toast";
import { biogenicPair } from "@/lib/biogenicPair";
import { hasYearFactors } from "@/lib/emissionMath";
import { percentChange } from "@/lib/periodMath";
import { scope2SourceYear } from "@/lib/scope2";

interface Props {
  sources: EmissionSource[];
  onUpdateSource: (source: EmissionSource) => Promise<boolean>;
  onRemoveSource: (id: string | string[]) => Promise<boolean>;
  years?: number[];
}

const scopeBadgeClass: Record<number, string> = {
  1: "bg-scope1/15 text-scope1 border-scope1/30",
  2: "bg-scope2/15 text-scope2 border-scope2/30",
  3: "bg-scope3/15 text-scope3 border-scope3/30",
};
const number = (value: number, digits = 2) => value.toLocaleString("pt-BR", { maximumFractionDigits: digits });

/** Variação entre o primeiro e o último ano lançados da fonte; um ano em branco não conta como zero. */
function Variation({ source, years }: { source: EmissionSource; years: number[] }) {
  const filled = years.filter(year => source.years[year]);
  const [first, last] = [filled[0], filled[filled.length - 1]];
  const change = filled.length > 1 ? percentChange(source.years[last].emission, source.years[first].emission) : null;
  if (change === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className={change < 0 ? "text-primary" : change > 0 ? "text-destructive" : ""}>
      {change < 0 ? "↓" : change > 0 ? "↑" : "–"} {number(Math.abs(change), 1)}%
      <span className="block text-[10px] font-normal text-muted-foreground">{first}→{last}</span>
    </span>
  );
}

export default function InventoryTable({ sources, onUpdateSource, onRemoveSource, years }: Props) {
  const { canWrite } = useOrganization();
  const columns = sortedYears(years);
  const [editing, setEditing] = useState<EmissionSource | null>(null);
  const columnCount = 6 + columns.length + (canWrite ? 1 : 0);

  const row = (item: EmissionSource, lead: React.ReactNode) => {
    const pair = biogenicPair(sources, item);
    return (
      <TableRow key={item.id} className={item.isBiomass ? "text-muted-foreground" : ""}>
        {lead}
        <TableCell className="text-sm">{getCategoryLabel(item.scope, item.categoryId)}</TableCell>
        <TableCell className="text-sm">{item.source}</TableCell>
        <TableCell className="text-xs font-mono">{item.gas}</TableCell>
        <TableCell className="text-right text-xs">
          {item.inputUnit === "tCO2e" ? "direto" : hasYearFactors(item) ? "por ano" : <>{number(item.emissionFactor, 6)}<span className="block text-[10px] text-muted-foreground">{item.emissionFactorUnit}</span></>}
        </TableCell>
        {columns.map(year => {
          const entry = item.years[year];
          if (!entry) return <TableCell key={year} className="text-right text-muted-foreground">—</TableCell>;
          const market = item.scope === 2 ? scope2SourceYear(item, year).marketEmission : undefined;
          return (
            <TableCell key={year} className="text-right tabular-nums">
              <span className="block text-[10px] text-muted-foreground">{number(entry.activityData)} {item.inputUnit}{entry.emissionFactor !== undefined && ` × ${number(entry.emissionFactor, 4)}`}</span>
              <span className="font-medium">{number(entry.emission)}{item.scope === 2 && " (L)"}</span>
              {item.scope === 2 && <span className="block text-[10px] text-muted-foreground">{market == null ? "Mercado não informado" : `${number(market)} (M)`}</span>}
            </TableCell>
          );
        })}
        <TableCell className="text-right text-sm font-medium"><Variation source={item} years={columns} /></TableCell>
        {canWrite && (
          <TableCell>
            <div className="flex items-center gap-1 justify-center">
              <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Editar ${item.source}`} onClick={() => setEditing(item)}><Pencil className="h-3.5 w-3.5" /></Button>
              <ConfirmDelete name={item.source}
                description={pair ? "deixa de contar nos totais, junto com o CO₂ biogênico do mesmo consumo. Os registros continuam na trilha de auditoria." : undefined}
                onConfirm={async () => { if (await onRemoveSource(pair ? [item.id, pair.id] : item.id)) toast({ title: "Fonte cancelada" }); }} />
            </div>
          </TableCell>
        )}
      </TableRow>
    );
  };

  const biomass = sources.filter(s => s.isBiomass);

  return (
    <Card className="animate-fade-in">
      <CardHeader>
        <CardTitle className="font-display">Inventário de Emissões GEE — Protocolo GHG</CardTitle>
        <p className="text-xs text-muted-foreground">Emissão (tCO₂e) = dado de atividade × fator de emissão × GWP, convertida conforme a unidade do fator. “—” indica ano sem lançamento.</p>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Escopo</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead>Fonte</TableHead>
              <TableHead>Gás</TableHead>
              <TableHead className="text-right">Fator</TableHead>
              {columns.map(year => <TableHead key={year} className="text-right">{year}</TableHead>)}
              <TableHead className="text-right">Variação</TableHead>
              {canWrite && <TableHead className="text-center w-24">Ações</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sources.length === 0 && (
              <TableRow><TableCell colSpan={columnCount} className="py-10 text-center text-sm text-muted-foreground">Nenhuma fonte cadastrada. Comece pelas abas de Escopo 1, 2 e 3 ou importe uma planilha.</TableCell></TableRow>
            )}
            {[1, 2, 3].flatMap(scope => {
              const items = sources.filter(s => s.scope === scope && !s.isBiomass);
              return items.map((item, index) => row(item, index === 0 && (
                <TableCell rowSpan={items.length} className="align-top font-medium"><Badge variant="outline" className={`whitespace-nowrap ${scopeBadgeClass[scope]}`}>Escopo {scope}</Badge></TableCell>
              )));
            })}
            {biomass.length > 0 && (
              <TableRow><TableCell colSpan={columnCount} className="bg-muted/50 font-display font-semibold text-sm">CO₂ biogênico (em t CO₂, fora dos totais)</TableCell></TableRow>
            )}
            {biomass.map(item => row(item, <TableCell><Badge variant="outline" className="border-dashed">Biomassa</Badge></TableCell>))}
          </TableBody>
        </Table>
      </CardContent>
      {editing && <SourceEditDialog key={editing.id} source={editing} sources={sources} years={columns} onUpdateSource={onUpdateSource} onClose={() => setEditing(null)} />}
    </Card>
  );
}
