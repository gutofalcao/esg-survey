import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { type ReductionTarget, YEARS } from "@/data/ghgData";
import ConfirmDelete from "@/components/ConfirmDelete";
import { useOrganization } from "@/contexts/OrganizationContext";
import { Plus, Pencil, Target } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";

interface Props {
  targets: ReductionTarget[];
  baseYear: number;
  onAdd: (target: ReductionTarget) => Promise<boolean>;
  onUpdate: (target: ReductionTarget) => Promise<boolean>;
  onRemove: (id: string) => Promise<boolean>;
}

const emptyTarget: Omit<ReductionTarget, "id"> = {
  scope: 1,
  baseYear: YEARS[0],
  targetYear: new Date().getFullYear() + 5,
  reductionPercent: 30,
  type: "absoluta",
  intensityMetric: "",
};

export default function TargetForm({ targets, baseYear, onAdd, onUpdate, onRemove }: Props) {
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const { canWrite } = useOrganization();
  const [saving, setSaving] = useState(false);
  const blank = { ...emptyTarget, baseYear };
  const [form, setForm] = useState(blank);

  const resetForm = () => {
    setForm(blank);
    setEditingId(null);
  };

  const handleEdit = (t: ReductionTarget) => {
    setForm({ scope: t.scope, baseYear: t.baseYear, targetYear: t.targetYear, reductionPercent: t.reductionPercent, type: t.type, intensityMetric: t.intensityMetric });
    setEditingId(t.id);
    setOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const validYear = (year: number) => Number.isInteger(year) && year >= 1990 && year <= 2100;
    const problem = !(form.reductionPercent > 0 && form.reductionPercent <= 100) ? "O percentual deve ser maior que 0 e de no máximo 100."
      : !validYear(form.baseYear) || !validYear(form.targetYear) ? "Informe anos com quatro dígitos."
      : form.targetYear <= form.baseYear ? "O ano da meta deve ser posterior ao ano base." : null;
    if (problem) {
      toast({ title: "Confira a meta", description: problem, variant: "destructive" });
      return;
    }
    setSaving(true);
    const saved = editingId ? await onUpdate({ ...form, id: editingId }) : await onAdd({ ...form, id: crypto.randomUUID() });
    setSaving(false);
    if (!saved) return;
    toast({ title: editingId ? "Meta atualizada" : "Meta adicionada" });
    resetForm();
    setOpen(false);
  };

  return (
    <Card className="animate-fade-in" style={{ animationDelay: "300ms" }}>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="font-display flex items-center gap-2">
          <Target className="h-5 w-5 text-primary" />
          Metas de Redução
        </CardTitle>
        {canWrite && <Dialog open={open} onOpenChange={(v) => { setOpen(v); resetForm(); }}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4 mr-1" />Nova Meta</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingId ? "Editar Meta" : "Nova Meta de Redução"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 pt-2" noValidate>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="target-scope">Escopo</Label>
                  <Select value={String(form.scope)} onValueChange={v => setForm(f => ({ ...f, scope: Number(v) as 1|2|3 }))}>
                    <SelectTrigger id="target-scope"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Escopo 1</SelectItem>
                      <SelectItem value="2">Escopo 2</SelectItem>
                      <SelectItem value="3">Escopo 3</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="target-type">Tipo de Meta</Label>
                  <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v as "absoluta"|"intensidade" }))}>
                    <SelectTrigger id="target-type"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="absoluta">Absoluta</SelectItem>
                      <SelectItem value="intensidade">Intensidade</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="target-base">Ano base</Label>
                  <Input id="target-base" type="number" value={form.baseYear} onChange={e => setForm(f => ({ ...f, baseYear: Number(e.target.value) }))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="target-year">Ano da meta</Label>
                  <Input id="target-year" type="number" value={form.targetYear} onChange={e => setForm(f => ({ ...f, targetYear: Number(e.target.value) }))} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="target-percent">Redução desejada (%)</Label>
                <Input id="target-percent" type="number" step="any" min={0} max={100} value={form.reductionPercent} onChange={e => setForm(f => ({ ...f, reductionPercent: Number(e.target.value) }))} />
              </div>
              {form.type === "intensidade" && (
                <div className="space-y-2">
                  <Label htmlFor="target-metric">Descrição da métrica</Label>
                  <p className="text-xs text-muted-foreground">O andamento usa a produção em toneladas da aba Desempenho.</p>
                  <Input id="target-metric" placeholder="tCO₂e por tonelada produzida" value={form.intensityMetric || ""} onChange={e => setForm(f => ({ ...f, intensityMetric: e.target.value }))} />
                </div>
              )}
              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? "Salvando…" : editingId ? "Salvar alterações" : "Adicionar meta"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>}
      </CardHeader>
      <CardContent>
        {targets.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">Nenhuma meta cadastrada. Clique em "Nova Meta" para começar.</p>
        ) : (
          <div className="space-y-3">
            {targets.map(t => (
              <div key={t.id} className="flex items-center justify-between rounded-lg border p-3 hover:shadow-sm transition-shadow">
                <div>
                  <p className="text-sm font-semibold">
                    Escopo {t.scope} — {t.type === "absoluta" ? "Absoluta" : "Intensidade"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Reduzir {t.reductionPercent}% até {t.targetYear} (base {t.baseYear})
                    {t.type === "intensidade" && t.intensityMetric ? ` · ${t.intensityMetric}` : ""}
                  </p>
                </div>
                {canWrite && <div className="flex gap-1">
                  <Button variant="ghost" size="icon" aria-label={`Editar meta do Escopo ${t.scope} para ${t.targetYear}`} onClick={() => handleEdit(t)}><Pencil className="h-4 w-4" /></Button>
                  <ConfirmDelete name={`Meta do Escopo ${t.scope} para ${t.targetYear}`} className="h-10 w-10" onConfirm={async () => { if (await onRemove(t.id)) toast({ title: "Meta cancelada" }); }} />
                </div>}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
