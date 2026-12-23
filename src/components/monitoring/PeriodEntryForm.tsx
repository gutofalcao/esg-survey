import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { EmissionSource } from "@/data/ghgData";
import { PeriodEntry, PeriodType, periodCount, periodLabel, MonthlyTarget, MONTH_LABELS } from "@/hooks/usePeriodMonitoring";
import { Save, Send, Lock, Unlock, Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { periodEmissionKg } from "@/lib/emissionMath";

interface Props {
  year: number;
  sources: EmissionSource[];
  entries: PeriodEntry[];
  targets?: MonthlyTarget[];
  onUpsert: (input: { source_id: string; period_type: PeriodType; period_index: number; activity_value: number; emission_kgco2e: number; notes?: string; status?: any }) => Promise<void>;
  onSetStatus: (id: string, status: "draft" | "review" | "closed") => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  draft: { label: "Rascunho", cls: "bg-muted text-muted-foreground" },
  review: { label: "Revisão", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  closed: { label: "Fechado", cls: "bg-primary/15 text-primary" },
};

export default function PeriodEntryForm({ year, sources, entries, targets = [], onUpsert, onSetStatus, onDelete }: Props) {
  const [sourceId, setSourceId] = useState<string>(sources[0]?.id ?? "");
  const source = sources.find(s => s.id === sourceId);
  const freq = (source as any)?.monitoringFrequency ?? "anual";
  const type: PeriodType = freq === "mensal" ? "monthly" : freq === "trimestral" ? "quarterly" : "annual";
  const count = periodCount(type);

  const [draft, setDraft] = useState<Record<number, { activity: string; emission: string; notes: string }>>({});

  const sourceEntries = useMemo(
    () => entries.filter(e => e.source_id === sourceId && e.period_type === type),
    [entries, sourceId, type]
  );

  const getEntry = (idx: number) => sourceEntries.find(e => e.period_index === idx);

  const handleSave = async (idx: number) => {
    if (!source) return;
    const existing = getEntry(idx);
    const d = draft[idx] ?? {
      activity: existing?.activity_value?.toString() ?? "",
      emission: existing?.emission_kgco2e?.toString() ?? "",
      notes: existing?.notes ?? "",
    };
    const activity = parseFloat(d.activity);
    const emission = d.emission === "" ? periodEmissionKg(source, year, activity) : parseFloat(d.emission);
    if (isNaN(activity) || activity < 0) {
      toast({ title: "Informe um valor de atividade válido", variant: "destructive" });
      return;
    }
    await onUpsert({
      source_id: source.id,
      period_type: type,
      period_index: idx,
      activity_value: activity,
      emission_kgco2e: isNaN(emission) ? 0 : emission,
      notes: d.notes,
    });
    toast({ title: `${periodLabel(type, idx)} ${year} salvo` });

    // Alerta de orçamento estourado (apenas mensal — meta é mensal)
    if (type === "monthly" && source) {
      const newTotal = entries
        .filter(e => e.period_type === "monthly" && e.period_index === idx
          && sources.find(s => s.id === e.source_id)?.scope === source.scope
          && e.source_id !== source.id)
        .reduce((acc, e) => acc + e.emission_kgco2e / 1000, 0)
        + (isNaN(emission) ? 0 : emission) / 1000;
      const scopeTarget = targets.find(t => t.month === idx && t.scope === source.scope)?.target_tco2e;
      const totalTarget = targets.find(t => t.month === idx && t.scope === null)?.target_tco2e;
      if (scopeTarget && newTotal > scopeTarget) {
        toast({
          title: `⚠️ Escopo ${source.scope} de ${MONTH_LABELS[idx - 1]} acima da meta`,
          description: `Realizado ${newTotal.toFixed(2)} tCO₂e excede meta ${scopeTarget.toFixed(2)} tCO₂e (+${(((newTotal - scopeTarget) / scopeTarget) * 100).toFixed(1)}%)`,
          variant: "destructive",
        });
      } else if (totalTarget) {
        const allMonthly = entries
          .filter(e => e.period_type === "monthly" && e.period_index === idx && e.source_id !== source.id)
          .reduce((acc, e) => acc + e.emission_kgco2e / 1000, 0)
          + (isNaN(emission) ? 0 : emission) / 1000;
        if (allMonthly > totalTarget) {
          toast({
            title: `⚠️ ${MONTH_LABELS[idx - 1]} acima da meta total`,
            description: `Realizado ${allMonthly.toFixed(2)} tCO₂e excede meta ${totalTarget.toFixed(2)} tCO₂e`,
            variant: "destructive",
          });
        }
      }
    }
  };

  if (sources.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Cadastre fontes de emissão primeiro nas abas de Escopo 1, 2 e 3.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="animate-fade-in">
      <CardHeader>
        <CardTitle className="text-base font-display">Lançamento periódico — {year}</CardTitle>
        <p className="text-sm text-muted-foreground">Selecione a fonte e preencha os valores por período. A frequência segue a configuração da fonte.</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[260px]">
            <label className="text-xs text-muted-foreground">Fonte de emissão</label>
            <Select value={sourceId} onValueChange={setSourceId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {sources.map(s => (
                  <SelectItem key={s.id} value={s.id}>
                    E{s.scope} · {s.source}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {source && (
            <div className="text-xs text-muted-foreground">
              Frequência: <span className="font-medium text-foreground">{freq}</span><br />
              Fator: {source.emissionFactor} {source.emissionFactorUnit} · GWP {source.gwp}
            </div>
          )}
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-20">Período</TableHead>
              <TableHead>Atividade ({source?.inputUnit})</TableHead>
              <TableHead>Emissão (kgCO₂e)</TableHead>
              <TableHead>Notas</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-40 text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: count }, (_, i) => i + 1).map(idx => {
              const existing = getEntry(idx);
              const d = draft[idx] ?? {
                activity: existing?.activity_value?.toString() ?? "",
                emission: existing?.emission_kgco2e?.toString() ?? "",
                notes: existing?.notes ?? "",
              };
              const locked = existing?.status === "closed";
              const stat = existing ? STATUS_LABEL[existing.status] : null;
              return (
                <TableRow key={idx}>
                  <TableCell className="font-medium">{periodLabel(type, idx)}</TableCell>
                  <TableCell>
                    <Input type="number" step="any" min={0} disabled={locked}
                      value={d.activity}
                      onChange={e => setDraft(p => ({ ...p, [idx]: { ...d, activity: e.target.value } }))}
                      placeholder="0" className="max-w-[140px]" />
                  </TableCell>
                  <TableCell>
                    <Input type="number" step="any" min={0} disabled={locked}
                      value={d.emission}
                      onChange={e => setDraft(p => ({ ...p, [idx]: { ...d, emission: e.target.value } }))}
                      placeholder="auto" className="max-w-[140px]" />
                  </TableCell>
                  <TableCell>
                    <Input disabled={locked}
                      value={d.notes}
                      onChange={e => setDraft(p => ({ ...p, [idx]: { ...d, notes: e.target.value } }))}
                      placeholder="—" />
                  </TableCell>
                  <TableCell>
                    {stat ? <Badge className={stat.cls} variant="secondary">{stat.label}</Badge> : <span className="text-xs text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1 justify-end">
                      <Button size="icon" variant="ghost" disabled={locked} onClick={() => handleSave(idx)} title="Salvar">
                        <Save className="h-4 w-4" />
                      </Button>
                      {existing && existing.status === "draft" && (
                        <Button size="icon" variant="ghost" onClick={() => onSetStatus(existing.id, "review")} title="Enviar para revisão">
                          <Send className="h-4 w-4" />
                        </Button>
                      )}
                      {existing && existing.status === "review" && (
                        <Button size="icon" variant="ghost" onClick={() => onSetStatus(existing.id, "closed")} title="Fechar período">
                          <Lock className="h-4 w-4" />
                        </Button>
                      )}
                      {existing && existing.status === "closed" && (
                        <Button size="icon" variant="ghost" onClick={() => onSetStatus(existing.id, "draft")} title="Reabrir">
                          <Unlock className="h-4 w-4" />
                        </Button>
                      )}
                      {existing && (
                        <Button size="icon" variant="ghost" className="text-destructive" onClick={() => onDelete(existing.id)} title="Remover">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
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
