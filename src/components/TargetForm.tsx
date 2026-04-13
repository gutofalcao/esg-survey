import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ReductionTarget, YEARS } from "@/data/ghgData";
import { Plus, Pencil, Trash2, Target } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";

interface Props {
  targets: ReductionTarget[];
  onAdd: (target: ReductionTarget) => void;
  onUpdate: (target: ReductionTarget) => void;
  onRemove: (id: string) => void;
}

const emptyTarget: Omit<ReductionTarget, "id"> = {
  scope: 1,
  baseYear: YEARS[0],
  targetYear: new Date().getFullYear() + 5,
  reductionPercent: 30,
  type: "absoluta",
  intensityMetric: "",
};

export default function TargetForm({ targets, onAdd, onUpdate, onRemove }: Props) {
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyTarget);

  const resetForm = () => {
    setForm(emptyTarget);
    setEditingId(null);
  };

  const handleEdit = (t: ReductionTarget) => {
    setForm({ scope: t.scope, baseYear: t.baseYear, targetYear: t.targetYear, reductionPercent: t.reductionPercent, type: t.type, intensityMetric: t.intensityMetric });
    setEditingId(t.id);
    setOpen(true);
  };

  const handleSubmit = () => {
    if (form.reductionPercent <= 0 || form.reductionPercent > 100) {
      toast({ title: "Erro", description: "O percentual deve estar entre 1 e 100.", variant: "destructive" });
      return;
    }
    if (editingId) {
      onUpdate({ ...form, id: editingId });
      toast({ title: "Meta atualizada" });
    } else {
      onAdd({ ...form, id: crypto.randomUUID() });
      toast({ title: "Meta adicionada" });
    }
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
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4 mr-1" />Nova Meta</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingId ? "Editar Meta" : "Nova Meta de Redução"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Escopo</Label>
                  <Select value={String(form.scope)} onValueChange={v => setForm(f => ({ ...f, scope: Number(v) as 1|2|3 }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Escopo 1</SelectItem>
                      <SelectItem value="2">Escopo 2</SelectItem>
                      <SelectItem value="3">Escopo 3</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Tipo de Meta</Label>
                  <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v as "absoluta"|"intensidade" }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="absoluta">Absoluta</SelectItem>
                      <SelectItem value="intensidade">Intensidade</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Ano Base</Label>
                  <Input type="number" value={form.baseYear} onChange={e => setForm(f => ({ ...f, baseYear: Number(e.target.value) }))} />
                </div>
                <div className="space-y-2">
                  <Label>Ano Meta</Label>
                  <Input type="number" value={form.targetYear} onChange={e => setForm(f => ({ ...f, targetYear: Number(e.target.value) }))} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Redução Desejada (%)</Label>
                <Input type="number" min={1} max={100} value={form.reductionPercent} onChange={e => setForm(f => ({ ...f, reductionPercent: Number(e.target.value) }))} />
              </div>
              {form.type === "intensidade" && (
                <div className="space-y-2">
                  <Label>Métrica de Intensidade</Label>
                  <Input placeholder="ex: tCO₂e / ton produzida" value={form.intensityMetric || ""} onChange={e => setForm(f => ({ ...f, intensityMetric: e.target.value }))} />
                </div>
              )}
              <Button className="w-full" onClick={handleSubmit}>
                {editingId ? "Salvar Alterações" : "Adicionar Meta"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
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
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => handleEdit(t)}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" onClick={() => { onRemove(t.id); toast({ title: "Meta removida" }); }}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
