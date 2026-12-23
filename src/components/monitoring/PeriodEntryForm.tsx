import { useState } from "react";
import { Lock, Save, Send, Unlock } from "lucide-react";
import ConfirmDelete from "@/components/ConfirmDelete";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useOrganization } from "@/contexts/OrganizationContext";
import type { EmissionSource } from "@/data/ghgData";
import { MONTH_LABELS, periodLabel, type MonthlyTarget, type PeriodEntry, type PeriodEntryInput, type PeriodStatus, type PeriodType } from "@/hooks/usePeriodMonitoring";
import { toast } from "@/hooks/use-toast";
import { hasYearFactors, periodEmissionKg } from "@/lib/emissionMath";
import { countedEntries, frequencyType, monthlyTonnes, periodCount } from "@/lib/periodMath";
import { numberFrom } from "@/lib/yearInputs";

interface Props {
  year: number;
  sources: EmissionSource[];
  entries: PeriodEntry[];
  targets: MonthlyTarget[];
  onUpsert: (input: PeriodEntryInput) => Promise<boolean>;
  onSetStatus: (id: string, status: PeriodStatus) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}

const STATUS_LABEL: Record<PeriodStatus, { label: string; cls: string }> = {
  draft: { label: "Rascunho", cls: "bg-muted text-muted-foreground" },
  review: { label: "Revisão", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  closed: { label: "Fechado", cls: "bg-primary/15 text-primary" },
};
const number = (value: number, digits = 2) => value.toLocaleString("pt-BR", { maximumFractionDigits: digits });

export default function PeriodEntryForm({ year, sources, entries, targets, onUpsert, onSetStatus, onDelete }: Props) {
  const [chosenId, setChosenId] = useState("");
  const source = sources.find(s => s.id === chosenId) ?? sources[0];

  if (!source) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Cadastre fontes de emissão primeiro nas abas de Escopo 1, 2 e 3.
        </CardContent>
      </Card>
    );
  }

  const type = frequencyType(source);
  const factor = source.years[year]?.emissionFactor ?? source.emissionFactor;
  // Fonte com fator anual (SIN, misturas) sem o fator deste ano: a emissão calculada é uma estimativa.
  const provisionalFactor = hasYearFactors(source) && source.years[year]?.emissionFactor === undefined;

  const save = async (index: number, input: Pick<PeriodEntryInput, "activity_value" | "emission_kgco2e" | "notes">) => {
    const row: PeriodEntryInput = { source_id: source.id, period_type: type, period_index: index, ...input };
    if (!(await onUpsert(row))) return false;
    toast({ title: `${periodLabel(type, index)} ${year} salvo` });
    if (type === "monthly" && !source.isBiomass) warnOverBudget(index, row);
    return true;
  };

  const warnOverBudget = (month: number, row: PeriodEntryInput) => {
    const others = entries.filter(e => !(e.source_id === row.source_id && e.period_type === row.period_type && e.period_index === row.period_index));
    const counted = countedEntries([...others, { ...row, year }], sources);
    const scopeIds = new Set(sources.filter(s => s.scope === source.scope).map(s => s.id));
    const checks = [
      { label: `Escopo ${source.scope} de ${MONTH_LABELS[month - 1]}`, scope: source.scope as number | null, total: monthlyTonnes(counted.filter(e => scopeIds.has(e.source_id)))[month - 1] },
      { label: `Total de ${MONTH_LABELS[month - 1]}`, scope: null, total: monthlyTonnes(counted)[month - 1] },
    ];
    for (const check of checks) {
      const target = targets.find(t => t.month === month && t.scope === check.scope)?.target_tco2e;
      if (target && check.total > target) {
        toast({ title: `${check.label} acima da meta`, description: `Realizado ${number(check.total)} tCO₂e, meta ${number(target)} tCO₂e.`, variant: "destructive" });
        return;
      }
    }
  };

  return (
    <Card className="animate-fade-in">
      <CardHeader>
        <CardTitle className="text-base font-display">Lançamento periódico — {year}</CardTitle>
        <p className="text-sm text-muted-foreground">Selecione a fonte e preencha os valores por período. A frequência segue a configuração da fonte. Estes lançamentos são de acompanhamento e não alteram o inventário anual.</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[240px] space-y-1">
            <Label htmlFor="period-source" className="text-xs text-muted-foreground">Fonte de emissão</Label>
            <Select value={source.id} onValueChange={setChosenId}>
              <SelectTrigger id="period-source"><SelectValue /></SelectTrigger>
              <SelectContent>
                {sources.map(s => <SelectItem key={s.id} value={s.id}>E{s.scope} · {s.source}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="text-xs text-muted-foreground">
            Frequência: <span className="font-medium text-foreground">{source.monitoringFrequency ?? "anual"}</span><br />
            Fator: {number(factor, 6)} {source.emissionFactorUnit} · GWP {number(source.gwp)}
          </div>
        </div>
        {provisionalFactor && (
          <p role="status" className="text-xs text-amber-700 dark:text-amber-400">O fator de {year} ainda não foi cadastrado nesta fonte. As emissões abaixo usam o último fator conhecido e são provisórias.</p>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-20">Período</TableHead>
              <TableHead>Atividade ({source.inputUnit})</TableHead>
              <TableHead>Emissão (kgCO₂e)</TableHead>
              <TableHead>Notas</TableHead>
              <TableHead>Situação</TableHead>
              <TableHead className="w-40 text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: periodCount(type) }, (_, i) => i + 1).map(index => {
              const entry = entries.find(e => e.source_id === source.id && e.period_type === type && e.period_index === index);
              // A chave recomeça a linha ao trocar de fonte, ano ou frequência e depois de salvar: um rascunho nunca passa para outra fonte.
              return <EntryRow key={[source.id, year, type, index, entry?.updated_at].join("|")} label={periodLabel(type, index)} entry={entry}
                compute={activity => periodEmissionKg(source, year, activity)} onSave={input => save(index, input)} onSetStatus={onSetStatus} onDelete={onDelete} />;
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function EntryRow({ label, entry, compute, onSave, onSetStatus, onDelete }: {
  label: string; entry: PeriodEntry | undefined; compute: (activity: number) => number;
  onSave: (input: Pick<PeriodEntryInput, "activity_value" | "emission_kgco2e" | "notes">) => Promise<boolean>;
  onSetStatus: Props["onSetStatus"]; onDelete: Props["onDelete"];
}) {
  const { canWrite, canManage } = useOrganization();
  const storedIsManual = !!entry && Math.abs(entry.emission_kgco2e - compute(entry.activity_value)) > 0.01;
  const [activity, setActivity] = useState(entry ? String(entry.activity_value) : "");
  const [manual, setManual] = useState(storedIsManual ? String(entry.emission_kgco2e) : "");
  const [manualTouched, setManualTouched] = useState(false);
  const [notes, setNotes] = useState(entry?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const locked = !canWrite || entry?.status === "closed" || busy;

  const activityValue = numberFrom(activity);
  const validActivity = activityValue !== null && Number.isFinite(activityValue) && activityValue >= 0;
  const automatic = validActivity ? compute(activityValue) : null;
  const status = entry ? STATUS_LABEL[entry.status] : null;
  const run = async (action: () => Promise<unknown>) => { setBusy(true); try { await action(); } finally { setBusy(false); } };

  const handleSave = () => {
    const emission = manual.trim() ? numberFrom(manual) : automatic;
    if (!validActivity || emission === null || !Number.isFinite(emission) || emission < 0) {
      toast({ title: "Confira os valores", description: "Atividade e emissão precisam ser números iguais ou maiores que zero.", variant: "destructive" });
      return;
    }
    run(() => onSave({ activity_value: activityValue, emission_kgco2e: emission, notes: notes.trim() }));
  };

  return (
    <TableRow>
      <TableCell className="font-medium">{label}</TableCell>
      <TableCell>
        <Input type="number" step="any" min={0} disabled={locked} value={activity} aria-label={`Atividade em ${label}`} className="min-w-28 max-w-[140px]"
          // Mudar o consumo recalcula a emissão; só permanece um valor digitado agora pela pessoa.
          onChange={e => { setActivity(e.target.value); if (!manualTouched) setManual(""); }} />
      </TableCell>
      <TableCell>
        <Input type="number" step="any" min={0} disabled={locked} value={manual} aria-label={`Emissão em ${label}`} className="min-w-28 max-w-[140px]"
          placeholder={automatic === null ? "automática" : number(automatic)}
          onChange={e => { setManual(e.target.value); setManualTouched(e.target.value !== ""); }} />
        {manual.trim() !== "" && <span className="text-[10px] text-muted-foreground">Informada manualmente</span>}
      </TableCell>
      <TableCell><Input disabled={locked} value={notes} onChange={e => setNotes(e.target.value)} aria-label={`Notas de ${label}`} className="min-w-28" /></TableCell>
      <TableCell>{status ? <Badge className={status.cls} variant="secondary">{status.label}</Badge> : <span className="text-xs text-muted-foreground">—</span>}</TableCell>
      <TableCell>
        <div className="flex gap-1 justify-end">
          {canWrite && entry?.status !== "closed" && (
            <Button size="icon" variant="ghost" disabled={busy} onClick={handleSave} title="Salvar" aria-label={`Salvar ${label}`}><Save className="h-4 w-4" /></Button>
          )}
          {canWrite && entry?.status === "draft" && (
            <Button size="icon" variant="ghost" disabled={busy} onClick={() => run(() => onSetStatus(entry.id, "review"))} title="Enviar para revisão" aria-label={`Enviar ${label} para revisão`}><Send className="h-4 w-4" /></Button>
          )}
          {canWrite && entry?.status === "review" && (
            <Button size="icon" variant="ghost" disabled={busy} onClick={() => run(() => onSetStatus(entry.id, "closed"))} title="Fechar período" aria-label={`Fechar ${label}`}><Lock className="h-4 w-4" /></Button>
          )}
          {canManage && entry?.status === "closed" && (
            <Button size="icon" variant="ghost" disabled={busy} onClick={() => run(() => onSetStatus(entry.id, "draft"))} title="Reabrir" aria-label={`Reabrir ${label}`}><Unlock className="h-4 w-4" /></Button>
          )}
          {canWrite && entry && entry.status !== "closed" && (
            <ConfirmDelete name={`Lançamento de ${label}`} className="h-10 w-10" onConfirm={() => onDelete(entry.id)} />
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}
