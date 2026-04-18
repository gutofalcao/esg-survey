import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Target, Save, AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { MONTH_LABELS, MonthlyTarget, PeriodEntry } from "@/hooks/usePeriodMonitoring";

type ScopeKey = "all" | "1" | "2" | "3";

interface Props {
  year: number;
  targets: MonthlyTarget[];
  entries: PeriodEntry[];
  onUpsertTarget: (month: number, scope: number | null, target_tco2e: number) => Promise<void>;
}

function realizedByMonth(entries: PeriodEntry[], scope: ScopeKey, sourcesScopeMap: Map<string, number>) {
  const arr = Array(12).fill(0);
  entries.forEach(e => {
    const sScope = sourcesScopeMap.get(e.source_id);
    if (scope !== "all" && sScope !== Number(scope)) return;
    const t = e.emission_kgco2e / 1000;
    if (e.period_type === "monthly") arr[e.period_index - 1] += t;
    else if (e.period_type === "quarterly") {
      const start = (e.period_index - 1) * 3;
      for (let i = 0; i < 3; i++) arr[start + i] += t / 3;
    } else {
      for (let i = 0; i < 12; i++) arr[i] += t / 12;
    }
  });
  return arr;
}

export default function MonthlyTargetsManager({
  year,
  targets,
  entries,
  onUpsertTarget,
  sourcesScopeMap,
}: Props & { sourcesScopeMap: Map<string, number> }) {
  const [scope, setScope] = useState<ScopeKey>("all");
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [bulkValue, setBulkValue] = useState("");

  const scopeNum: number | null = scope === "all" ? null : Number(scope);

  const targetByMonth = useMemo(() => {
    const map = new Map<number, MonthlyTarget>();
    targets.filter(t => (scopeNum === null ? t.scope === null : t.scope === scopeNum))
      .forEach(t => map.set(t.month, t));
    return map;
  }, [targets, scopeNum]);

  const realized = useMemo(
    () => realizedByMonth(entries, scope, sourcesScopeMap),
    [entries, scope, sourcesScopeMap]
  );

  const overBudgetMonths = realized
    .map((v, i) => ({ month: i + 1, realized: v, target: targetByMonth.get(i + 1)?.target_tco2e ?? 0 }))
    .filter(d => d.target > 0 && d.realized > d.target);

  const handleSave = async (month: number) => {
    const raw = drafts[month] ?? targetByMonth.get(month)?.target_tco2e?.toString() ?? "";
    const v = parseFloat(raw);
    if (isNaN(v) || v < 0) {
      toast({ title: "Informe um valor válido", variant: "destructive" });
      return;
    }
    await onUpsertTarget(month, scopeNum, v);
    const realizedV = realized[month - 1];
    if (v > 0 && realizedV > v) {
      toast({
        title: `⚠️ ${MONTH_LABELS[month - 1]} acima da meta`,
        description: `Realizado ${realizedV.toFixed(2)} tCO₂e excede meta ${v.toFixed(2)} tCO₂e (+${(((realizedV - v) / v) * 100).toFixed(1)}%)`,
        variant: "destructive",
      });
    } else {
      toast({ title: `Meta de ${MONTH_LABELS[month - 1]} ${year} salva` });
    }
  };

  const handleBulkApply = async () => {
    const v = parseFloat(bulkValue);
    if (isNaN(v) || v < 0) {
      toast({ title: "Informe um valor válido para distribuir", variant: "destructive" });
      return;
    }
    for (let m = 1; m <= 12; m++) {
      await onUpsertTarget(m, scopeNum, v);
    }
    toast({ title: `Meta de ${v.toFixed(2)} tCO₂e/mês aplicada aos 12 meses` });
    setBulkValue("");
    setDrafts({});
  };

  const handleAnnualSplit = async () => {
    const v = parseFloat(bulkValue);
    if (isNaN(v) || v <= 0) {
      toast({ title: "Informe a meta anual em tCO₂e", variant: "destructive" });
      return;
    }
    const monthly = v / 12;
    for (let m = 1; m <= 12; m++) {
      await onUpsertTarget(m, scopeNum, monthly);
    }
    toast({ title: `Meta anual de ${v.toFixed(2)} tCO₂e dividida em 12 meses (${monthly.toFixed(2)}/mês)` });
    setBulkValue("");
    setDrafts({});
  };

  return (
    <Card className="animate-fade-in">
      <CardHeader>
        <CardTitle className="text-base font-display flex items-center gap-2">
          <Target className="h-5 w-5 text-primary" />
          Metas mensais — orçamento de carbono {year}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Defina o limite de emissões (tCO₂e) por mês. Alertas são disparados quando o realizado ultrapassa o orçamento.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="text-xs text-muted-foreground">Escopo</label>
            <Select value={scope} onValueChange={v => { setScope(v as ScopeKey); setDrafts({}); }}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Total (todos)</SelectItem>
                <SelectItem value="1">Escopo 1</SelectItem>
                <SelectItem value="2">Escopo 2</SelectItem>
                <SelectItem value="3">Escopo 3</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="text-xs text-muted-foreground">Aplicar valor em massa (tCO₂e)</label>
            <Input type="number" step="any" min={0} value={bulkValue}
              onChange={e => setBulkValue(e.target.value)}
              placeholder="Ex: 100" />
          </div>
          <Button variant="outline" onClick={handleBulkApply} className="gap-2">
            <Save className="h-4 w-4" /> Igual nos 12 meses
          </Button>
          <Button variant="outline" onClick={handleAnnualSplit} className="gap-2">
            <Save className="h-4 w-4" /> Dividir meta anual
          </Button>
        </div>

        {overBudgetMonths.length > 0 && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
            <div>
              <div className="font-medium text-destructive">
                {overBudgetMonths.length} {overBudgetMonths.length === 1 ? "mês acima" : "meses acima"} do orçamento
              </div>
              <div className="text-xs text-muted-foreground">
                {overBudgetMonths.map(o =>
                  `${MONTH_LABELS[o.month - 1]} (${o.realized.toFixed(1)} > ${o.target.toFixed(1)})`
                ).join(" · ")}
              </div>
            </div>
          </div>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-20">Mês</TableHead>
              <TableHead>Meta (tCO₂e)</TableHead>
              <TableHead>Realizado (tCO₂e)</TableHead>
              <TableHead>Variação</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24 text-right">Salvar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 12 }, (_, i) => i + 1).map(month => {
              const t = targetByMonth.get(month);
              const targetV = t?.target_tco2e ?? 0;
              const realizedV = realized[month - 1];
              const draft = drafts[month] ?? (t ? String(targetV) : "");
              const variance = targetV > 0 ? ((realizedV - targetV) / targetV) * 100 : null;
              const over = targetV > 0 && realizedV > targetV;
              return (
                <TableRow key={month}>
                  <TableCell className="font-medium">{MONTH_LABELS[month - 1]}</TableCell>
                  <TableCell>
                    <Input type="number" step="any" min={0}
                      value={draft}
                      onChange={e => setDrafts(p => ({ ...p, [month]: e.target.value }))}
                      placeholder="—" className="max-w-[140px]" />
                  </TableCell>
                  <TableCell className="text-sm">{realizedV.toFixed(2)}</TableCell>
                  <TableCell className="text-sm">
                    {variance === null ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <span className={over ? "text-destructive font-medium" : "text-primary"}>
                        {variance >= 0 ? "+" : ""}{variance.toFixed(1)}%
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    {targetV === 0 ? (
                      <Badge variant="outline">Sem meta</Badge>
                    ) : over ? (
                      <Badge variant="destructive" className="gap-1">
                        <AlertTriangle className="h-3 w-3" />Acima
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="gap-1 bg-primary/15 text-primary">
                        <CheckCircle2 className="h-3 w-3" />Dentro
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="icon" variant="ghost" onClick={() => handleSave(month)} title="Salvar">
                      <Save className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
