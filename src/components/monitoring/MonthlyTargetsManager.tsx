import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Target, Save, AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useOrganization } from "@/contexts/OrganizationContext";
import type { EmissionSource } from "@/data/ghgData";
import { MONTH_LABELS, type MonthlyTarget, type PeriodEntry } from "@/hooks/usePeriodMonitoring";
import { countedEntries, monthlyTonnes } from "@/lib/periodMath";

type ScopeKey = "all" | "1" | "2" | "3";

interface Props {
  year: number;
  targets: MonthlyTarget[];
  entries: PeriodEntry[];
  sources: EmissionSource[];
  onSave: (scope: number | null, values: { month: number; target_tco2e: number }[]) => Promise<boolean>;
}

const fmt = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const ALL_MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export default function MonthlyTargetsManager({ year, targets, entries, sources, onSave }: Props) {
  const { canWrite } = useOrganization();
  const [saving, setSaving] = useState(false);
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

  const realized = useMemo(() => {
    const ids = new Set(sources.filter(s => scopeNum === null || s.scope === scopeNum).map(s => s.id));
    return monthlyTonnes(countedEntries(entries, sources).filter(e => ids.has(e.source_id)));
  }, [entries, sources, scopeNum]);

  const overBudgetMonths = realized
    .map((v, i) => ({ month: i + 1, realized: v, target: targetByMonth.get(i + 1)?.target_tco2e ?? 0 }))
    .filter(d => d.target > 0 && d.realized > d.target);

  const save = async (values: { month: number; target_tco2e: number }[], success: string) => {
    setSaving(true);
    const saved = await onSave(scopeNum, values);
    setSaving(false);
    if (!saved) return;
    toast({ title: success });
    setDrafts(previous => Object.fromEntries(Object.entries(previous).filter(([month]) => !values.some(v => v.month === Number(month)))));
    setBulkValue("");
  };

  const handleSave = (month: number) => {
    const value = Number(drafts[month] ?? targetByMonth.get(month)?.target_tco2e ?? NaN);
    if (drafts[month] === "" || !Number.isFinite(value) || value < 0) {
      toast({ title: "Informe um valor igual ou maior que zero", description: "Use 0 para deixar o mês sem meta.", variant: "destructive" });
      return;
    }
    save([{ month, target_tco2e: value }], `Meta de ${MONTH_LABELS[month - 1]} ${year} salva`);
  };

  const handleBulk = (split: boolean) => {
    const value = Number(bulkValue);
    if (bulkValue.trim() === "" || !Number.isFinite(value) || value <= 0) {
      toast({ title: "Informe um valor maior que zero em tCO₂e", variant: "destructive" });
      return;
    }
    const monthly = split ? value / 12 : value;
    save(ALL_MONTHS.map(month => ({ month, target_tco2e: monthly })), `Meta de ${fmt(monthly)} tCO₂e por mês aplicada aos 12 meses`);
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
            <Label htmlFor="budget-scope" className="text-xs text-muted-foreground">Escopo</Label>
            <Select value={scope} onValueChange={v => { setScope(v as ScopeKey); setDrafts({}); }}>
              <SelectTrigger id="budget-scope" className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Total (todos)</SelectItem>
                <SelectItem value="1">Escopo 1</SelectItem>
                <SelectItem value="2">Escopo 2</SelectItem>
                <SelectItem value="3">Escopo 3</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {canWrite && <>
            <div className="flex-1 min-w-[200px]">
              <Label htmlFor="budget-bulk" className="text-xs text-muted-foreground">Aplicar valor aos 12 meses (tCO₂e)</Label>
              <Input id="budget-bulk" type="number" step="any" min={0} value={bulkValue} onChange={e => setBulkValue(e.target.value)} placeholder="Ex: 100" />
            </div>
            <Button variant="outline" disabled={saving} onClick={() => handleBulk(false)} className="gap-2"><Save className="h-4 w-4" /> Igual nos 12 meses</Button>
            <Button variant="outline" disabled={saving} onClick={() => handleBulk(true)} className="gap-2"><Save className="h-4 w-4" /> Dividir meta anual</Button>
          </>}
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
                  `${MONTH_LABELS[o.month - 1]} (${fmt(o.realized)} > ${fmt(o.target)})`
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
            {ALL_MONTHS.map(month => {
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
                    <Input type="number" step="any" min={0} disabled={!canWrite} aria-label={`Meta de ${MONTH_LABELS[month - 1]}`}
                      value={draft}
                      onChange={e => setDrafts(p => ({ ...p, [month]: e.target.value }))}
                      placeholder="—" className="max-w-[140px]" />
                  </TableCell>
                  <TableCell className="text-sm">{fmt(realizedV)}</TableCell>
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
                    {canWrite && <Button size="icon" variant="ghost" disabled={saving} onClick={() => handleSave(month)} title="Salvar" aria-label={`Salvar meta de ${MONTH_LABELS[month - 1]}`}>
                      <Save className="h-4 w-4" />
                    </Button>}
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
