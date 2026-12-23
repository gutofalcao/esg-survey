import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { EmissionSource, CompanyInfo, getScopeTotal, getTotalEmissions, CONSOLIDATION_LABELS, getCategoryLabel } from "@/data/ghgData";
import { BookOpen, Calculator, FileCheck2, Sigma, Info } from "lucide-react";
import { useReferenceData } from "@/hooks/useReferenceData";
import { hasYearFactors } from "@/lib/emissionMath";
import { hasYearData } from "@/lib/inventoryYears";
import { percentChange } from "@/lib/periodMath";
import { inventoryTotalByScope2Method, scope2YearTotals } from "@/lib/scope2";

interface Props {
  sources: EmissionSource[];
  companyInfo: CompanyInfo;
}

export default function MethodologyValidation({ sources, companyInfo }: Props) {
  const years = (companyInfo.inventoryYears && companyInfo.inventoryYears.length > 0
    ? [...companyInfo.inventoryYears]
    : []
  ).sort((a, b) => a - b);

  const { gwp } = useReferenceData();

  return (
    <div className="space-y-6">
      <Card className="border-l-4 border-l-primary">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            Premissas Metodológicas (GHG Protocol / PBGHGP-FGV)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>Este inventário segue o <strong>Corporate Standard</strong> e o <strong>Corporate Value Chain (Scope 3) Standard</strong> do GHG Protocol, alinhado ao <strong>Programa Brasileiro GHG Protocol (FGV)</strong>.</p>
          <ul className="list-disc pl-6 space-y-1.5">
            <li><strong>Abordagem de consolidação:</strong> {CONSOLIDATION_LABELS[companyInfo.consolidationApproach]}.</li>
            <li><strong>Ano-base:</strong> {companyInfo.baseYear} — referência fixa para acompanhamento de metas e recálculos quando há mudanças estruturais (≥ 5%).</li>
            <li><strong>Anos do inventário:</strong> {years.join(", ") || "—"}.</li>
            <li><strong>Gases reportados:</strong> CO₂, CH₄, N₂O, HFCs, PFCs, SF₆ e NF₃ (7 gases do Protocolo de Quioto).</li>
            <li><strong>Métricas de GWP:</strong> AR5 do IPCC (horizonte de 100 anos).</li>
            <li><strong>Emissões de CO₂ biogênico</strong> (queima de biomassa) são reportadas <em>separadamente</em>, fora dos totais de Escopos 1, 2 e 3. O CH₄ e o N₂O da mesma queima entram no Escopo 1.</li>
            <li><strong>Escopo 2 — reporte duplo:</strong> o mesmo consumo é calculado por <em>location-based</em> (fator médio do SIN/MCTI ou fator de localização documentado) e <em>market-based</em> (fornecedor, contrato ou certificado). Os resultados não são somados; mercado sem dado permanece “não informado”, nunca igual a localização ou zero.</li>
            <li><strong>Unidade de reporte:</strong> tCO₂e (toneladas de CO₂ equivalente).</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-primary" />
            Fórmulas Utilizadas
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="rounded-lg border bg-muted/40 p-4 font-mono text-center">
            Emissão (tCO₂e) = (Dado de Atividade × Fator de Emissão × GWP) ÷ 1000
          </div>
          <p className="text-xs text-muted-foreground">
            A divisão por 1000 converte fatores expressos em kg. Fatores expressos em toneladas (por exemplo, tCO₂/MWh) não são divididos, e dados lançados diretamente em tCO₂e entram sem conversão.
          </p>
          <div className="grid md:grid-cols-2 gap-3">
            <div className="rounded-md border p-3">
              <p className="font-semibold mb-1">Total por Escopo</p>
              <p className="font-mono text-xs">E_escopo(ano) = Σ Emissão_fonte(ano) | escopo, não-biogênico</p>
            </div>
            <div className="rounded-md border p-3">
              <p className="font-semibold mb-1">Variação Interanual</p>
              <p className="font-mono text-xs">Δ% = ((Ano_atual − Ano_anterior) ÷ Ano_anterior) × 100</p>
            </div>
            <div className="rounded-md border p-3">
              <p className="font-semibold mb-1">Intensidade de Emissões</p>
              <p className="font-mono text-xs">I = Total tCO₂e ÷ Produção (t)</p>
            </div>
            <div className="rounded-md border p-3">
              <p className="font-semibold mb-1">Eletricidade — Location-based</p>
              <p className="font-mono text-xs">E_localização = Consumo (MWh) × FE_SIN (tCO₂/MWh)</p>
            </div>
            <div className="rounded-md border p-3">
              <p className="font-semibold mb-1">Eletricidade — Market-based</p>
              <p className="font-mono text-xs">E_mercado = Consumo (MWh) × FE_contrato (tCO₂/MWh)</p>
            </div>
          </div>

          <div>
            <p className="font-semibold mb-2 mt-2">GWP padrão (AR5 / 100 anos):</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(gwp).map(([gas, value]) => (
                <Badge key={gas} variant="secondary" className="font-mono">
                  {gas} = {value.toLocaleString("pt-BR")}
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sigma className="h-5 w-5 text-primary" />
            Totais por Ano
          </CardTitle>
        </CardHeader>
        <CardContent>
          {years.length === 0 ? (
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>Configure os anos do inventário em "Organização" para ver os totais.</AlertDescription>
            </Alert>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ano</TableHead>
                    <TableHead className="text-right">Escopo 1</TableHead>
                    <TableHead className="text-right">Escopo 2 (localização)</TableHead>
                    <TableHead className="text-right">Escopo 2 (mercado)</TableHead>
                    <TableHead className="text-right">Escopo 3</TableHead>
                    <TableHead className="text-right">Total localização (tCO₂e)</TableHead>
                    <TableHead className="text-right">Total mercado (tCO₂e)</TableHead>
                    <TableHead className="text-right">Δ% vs. ano anterior</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {years.map((y, idx) => {
                    const e1 = getScopeTotal(sources, 1, y);
                    const e2 = getScopeTotal(sources, 2, y);
                    const e3 = getScopeTotal(sources, 3, y);
                    const e2Market = scope2YearTotals(sources, y).marketBased;
                    const total = getTotalEmissions(sources, y);
                    const totalMarket = inventoryTotalByScope2Method(sources, y, "market");
                    // Ano aberto sem lançamentos não é queda de 100%.
                    const comparable = idx > 0 && hasYearData(sources, y) && hasYearData(sources, years[idx - 1]);
                    const v = comparable ? percentChange(total, getTotalEmissions(sources, years[idx - 1])) : null;
                    return (
                      <TableRow key={y}>
                        <TableCell className="font-semibold">{y}{y === companyInfo.baseYear && <Badge variant="outline" className="ml-2 text-[10px]">base</Badge>}</TableCell>
                        <TableCell className="text-right font-mono">{e1.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-right font-mono">{e2.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-right font-mono">{e2Market === null ? "Não informado" : e2Market.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-right font-mono">{e3.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-right font-mono font-semibold">{total.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-right font-mono font-semibold">{totalMarket === null ? "Não calculável" : totalMarket.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}</TableCell>
                        <TableCell className={`text-right font-mono ${v === null ? "text-muted-foreground" : v > 0 ? "text-destructive" : "text-primary"}`}>
                          {v === null ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(2)}%`}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileCheck2 className="h-5 w-5 text-primary" />
            Fatores de Emissão e Metodologias por Fonte
          </CardTitle>
        </CardHeader>
        <CardContent>
          {sources.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma fonte cadastrada.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Escopo</TableHead>
                    <TableHead>Categoria</TableHead>
                    <TableHead>Fonte</TableHead>
                    <TableHead>Gás</TableHead>
                    <TableHead className="text-right">FE</TableHead>
                    <TableHead>Unidade FE</TableHead>
                    <TableHead className="text-right">GWP</TableHead>
                    <TableHead>Metodologia</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sources.map(s => (
                    <TableRow key={s.id}>
                      <TableCell><Badge variant="outline">E{s.scope}</Badge></TableCell>
                      <TableCell className="text-xs">{getCategoryLabel(s.scope, s.categoryId)}</TableCell>
                      <TableCell className="text-xs font-medium">{s.source}</TableCell>
                      <TableCell className="text-xs">{s.gas}</TableCell>
                      <TableCell className="text-right font-mono text-xs">{hasYearFactors(s) ? "por ano" : s.emissionFactor.toLocaleString("pt-BR", { maximumFractionDigits: 6 })}</TableCell>
                      <TableCell className="text-xs">{s.emissionFactorUnit}</TableCell>
                      <TableCell className="text-right font-mono text-xs">{s.gwp}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{s.methodology}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>Referências normativas</AlertTitle>
        <AlertDescription className="text-xs space-y-1">
          <p>• GHG Protocol Corporate Accounting and Reporting Standard (WRI/WBCSD)</p>
          <p>• GHG Protocol Corporate Value Chain (Scope 3) Standard</p>
          <p>• Programa Brasileiro GHG Protocol — Especificações FGV/CES</p>
          <p>• IPCC 2006 Guidelines for National GHG Inventories e AR5 (GWP 100a)</p>
          <p>• MCTI — Fatores médios de emissão do SIN; DEFRA; Ecoinvent</p>
          <p>• ABNT NBR ISO 14064-1:2018 — Quantificação e relato de emissões e remoções de GEE</p>
        </AlertDescription>
      </Alert>
    </div>
  );
}
