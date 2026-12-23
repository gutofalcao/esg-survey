import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { EmissionSource } from "@/data/ghgData";
import {
  inventoryIntensityByScope2Method,
  inventoryTotalByScope2Method,
  scope2SourceYear,
  scope2YearTotals,
} from "@/lib/scope2";
import { FileCheck2, Info, MapPin } from "lucide-react";

interface Props {
  sources: EmissionSource[];
  year: number;
  production?: { year: number; volume: number; unit: string }[];
}

const fmt = (value: number | null, digits = 2) => value === null
  ? "Não informado"
  : value.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export default function Scope2Comparison({ sources, year, production = [] }: Props) {
  const totals = scope2YearTotals(sources, year);
  const totalLocation = inventoryTotalByScope2Method(sources, year, "location");
  const totalMarket = inventoryTotalByScope2Method(sources, year, "market");
  const productionRow = production.find(row => row.year === year && ["t", "toneladas"].includes(row.unit) && row.volume > 0);
  const intensity = inventoryIntensityByScope2Method(sources, year, productionRow?.volume ?? 0);
  const rows = sources.filter(source => source.scope === 2 && !source.isBiomass && source.years[year]);

  return (
    <Card data-testid="scope2-dual-report">
      <CardHeader>
        <CardTitle className="font-display text-base">Reporte duplo do Escopo 2 — {year}</CardTitle>
        <p className="text-xs text-muted-foreground">Os métodos são alternativas de reporte sobre o mesmo consumo e nunca são somados entre si.</p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-lg border border-scope2/30 bg-scope2/5 p-4" aria-labelledby={`scope2-location-${year}`}>
            <div className="flex items-center gap-2 text-sm font-medium text-scope2"><MapPin className="h-4 w-4" /><h3 id={`scope2-location-${year}`}>Localização (location-based)</h3></div>
            <p className="mt-1 text-xs text-muted-foreground">Fator médio da rede/SIN ou fator de localização informado.</p>
            <p className="mt-4 text-2xl font-display font-bold tabular-nums">{fmt(totals.locationBased)} <span className="text-xs font-normal">tCO₂e</span></p>
            <dl className="mt-3 space-y-1 border-t pt-3 text-xs">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Total do inventário</dt><dd className="font-medium tabular-nums">{fmt(totalLocation)} tCO₂e</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Intensidade total</dt><dd className="font-medium tabular-nums">{intensity.locationBased === null ? "Sem produção" : `${fmt(intensity.locationBased, 4)} tCO₂e/t`}</dd></div>
            </dl>
          </section>
          <section className="rounded-lg border border-primary/30 bg-primary/5 p-4" aria-labelledby={`scope2-market-${year}`}>
            <div className="flex items-center gap-2 text-sm font-medium text-primary"><FileCheck2 className="h-4 w-4" /><h3 id={`scope2-market-${year}`}>Mercado (market-based)</h3></div>
            <p className="mt-1 text-xs text-muted-foreground">Fatores de fornecedores, contratos ou certificados com evidência.</p>
            <p className="mt-4 text-2xl font-display font-bold tabular-nums">{fmt(totals.marketBased)}{totals.marketBased !== null && <span className="text-xs font-normal"> tCO₂e</span>}</p>
            <dl className="mt-3 space-y-1 border-t pt-3 text-xs">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Total do inventário</dt><dd className="font-medium tabular-nums">{totalMarket === null ? "Não calculável" : `${fmt(totalMarket)} tCO₂e`}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Intensidade total</dt><dd className="font-medium tabular-nums">{intensity.marketBased === null ? "Não calculável" : `${fmt(intensity.marketBased, 4)} tCO₂e/t`}</dd></div>
            </dl>
          </section>
        </div>

        {totals.missingMarketSources > 0 && <Alert><Info className="h-4 w-4" /><AlertTitle>Cobertura de mercado incompleta</AlertTitle><AlertDescription>{totals.missingMarketSources} fonte(s) com consumo não possui(em) fator de mercado. O total por mercado fica indisponível; ausência de dado não equivale a emissão zero.</AlertDescription></Alert>}
        {totals.missingMarketEvidence > 0 && <Alert><Info className="h-4 w-4" /><AlertTitle>Evidência de mercado pendente</AlertTitle><AlertDescription>{totals.missingMarketEvidence} fonte(s) possui(em) fator de mercado sem instrumento ou evidência identificada.</AlertDescription></Alert>}

        {rows.length > 0 && <div className="overflow-x-auto rounded-md border"><Table><TableHeader><TableRow><TableHead>Fonte</TableHead><TableHead className="text-right">Consumo (MWh)</TableHead><TableHead className="text-right">Localização (tCO₂e)</TableHead><TableHead className="text-right">Mercado (tCO₂e)</TableHead><TableHead>Instrumento de mercado</TableHead></TableRow></TableHeader><TableBody>
          {rows.map(source => { const result = scope2SourceYear(source, year); return <TableRow key={source.id}><TableCell className="font-medium">{source.source}</TableCell><TableCell className="text-right tabular-nums">{fmt(result.activityData)}</TableCell><TableCell className="text-right tabular-nums">{fmt(result.locationEmission)}</TableCell><TableCell className="text-right tabular-nums">{fmt(result.marketEmission)}</TableCell><TableCell className="text-xs text-muted-foreground">{result.marketInstrument ?? "Não informado"}</TableCell></TableRow>; })}
        </TableBody></Table></div>}
      </CardContent>
    </Card>
  );
}
