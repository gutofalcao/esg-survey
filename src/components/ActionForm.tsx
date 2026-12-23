import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ReductionAction, SCOPE1_CATEGORIES, SCOPE2_CATEGORIES, SCOPE3_CATEGORIES } from "@/data/ghgData";
import ConfirmDelete from "@/components/ConfirmDelete";
import { useOrganization } from "@/contexts/OrganizationContext";
import { formatDateOnly, todayIso } from "@/lib/dates";
import { Plus, Pencil, Sparkles, CheckCircle2, Clock, PlayCircle, DollarSign } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";

interface Props {
  actions: ReductionAction[];
  onAdd: (action: ReductionAction) => Promise<boolean>;
  onUpdate: (action: ReductionAction) => Promise<boolean>;
  onRemove: (id: string) => Promise<boolean>;
}

type ActionStatus = ReductionAction["status"];

const emptyAction: Omit<ReductionAction, "id"> = {
  title: "",
  description: "",
  scope: 1,
  categoryId: "combustao_estacionaria",
  estimatedReduction: 0,
  status: "planejada",
  deadline: "",
  responsible: "",
  investmentBRL: 0,
};

const statusConfig: Record<ActionStatus, { label: string; icon: typeof Clock; className: string }> = {
  "planejada": { label: "Planejada", icon: Clock, className: "bg-scope3/15 text-scope3 border-scope3/30" },
  "em andamento": { label: "Em Andamento", icon: PlayCircle, className: "bg-scope2/15 text-scope2 border-scope2/30" },
  "concluída": { label: "Concluída", icon: CheckCircle2, className: "bg-primary/15 text-primary border-primary/30" },
};

function getCategoriesForScope(scope: 1 | 2 | 3) {
  if (scope === 1) return SCOPE1_CATEGORIES.map(c => ({ id: c.id, label: c.label }));
  if (scope === 2) return SCOPE2_CATEGORIES.map(c => ({ id: c.id, label: c.label }));
  return SCOPE3_CATEGORIES.map(c => ({ id: c.id, label: c.label }));
}

export default function ActionForm({ actions, onAdd, onUpdate, onRemove }: Props) {
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const { canWrite } = useOrganization();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyAction);

  const resetForm = () => { setForm(emptyAction); setEditingId(null); };

  const handleEdit = (a: ReductionAction) => {
    setForm({ title: a.title, description: a.description, scope: a.scope, categoryId: a.categoryId, estimatedReduction: a.estimatedReduction, status: a.status, deadline: a.deadline, responsible: a.responsible, investmentBRL: a.investmentBRL });
    setEditingId(a.id);
    setOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const problem = !form.title.trim() ? "Informe o título da ação."
      : !(form.estimatedReduction >= 0) || !(form.investmentBRL >= 0) ? "Redução estimada e investimento não podem ser negativos." : null;
    if (problem) {
      toast({ title: "Confira a ação", description: problem, variant: "destructive" });
      return;
    }
    const action = { ...form, title: form.title.trim() };
    setSaving(true);
    const saved = editingId ? await onUpdate({ ...action, id: editingId }) : await onAdd({ ...action, id: crypto.randomUUID() });
    setSaving(false);
    if (!saved) return;
    toast({ title: editingId ? "Ação atualizada" : "Ação adicionada" });
    resetForm();
    setOpen(false);
  };

  const categories = getCategoriesForScope(form.scope);

  return (
    <Card className="animate-fade-in" style={{ animationDelay: "400ms" }}>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="font-display flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          Ações de Redução
        </CardTitle>
        {canWrite && <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4 mr-1" />Nova Ação</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingId ? "Editar Ação" : "Nova Ação de Redução"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 pt-2" noValidate>
              <div className="space-y-2">
                <Label htmlFor="action-title">Título</Label>
                <Input id="action-title" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Ex: Substituição de frota por veículos elétricos" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="action-description">Descrição</Label>
                <Textarea id="action-description" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Detalhe a ação de redução..." rows={3} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="action-scope">Escopo</Label>
                  <Select value={String(form.scope)} onValueChange={v => {
                    const scope = Number(v) as 1|2|3;
                    const cats = getCategoriesForScope(scope);
                    setForm(f => ({ ...f, scope, categoryId: cats[0]?.id || "" }));
                  }}>
                    <SelectTrigger id="action-scope"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Escopo 1</SelectItem>
                      <SelectItem value="2">Escopo 2</SelectItem>
                      <SelectItem value="3">Escopo 3</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="action-category">Categoria</Label>
                  <Select value={form.categoryId} onValueChange={v => setForm(f => ({ ...f, categoryId: v }))}>
                    <SelectTrigger id="action-category"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="action-status">Status</Label>
                  <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v as ActionStatus }))}>
                    <SelectTrigger id="action-status"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="planejada">Planejada</SelectItem>
                      <SelectItem value="em andamento">Em Andamento</SelectItem>
                      <SelectItem value="concluída">Concluída</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="action-reduction">Redução Estimada (tCO₂e)</Label>
                  <Input id="action-reduction" type="number" step="any" min={0} value={form.estimatedReduction} onChange={e => setForm(f => ({ ...f, estimatedReduction: Number(e.target.value) }))} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="action-responsible">Responsável</Label>
                  <Input id="action-responsible" value={form.responsible} onChange={e => setForm(f => ({ ...f, responsible: e.target.value }))} placeholder="Ex: Engenharia" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="action-deadline">Prazo</Label>
                  <Input id="action-deadline" type="date" value={form.deadline} onChange={e => setForm(f => ({ ...f, deadline: e.target.value }))} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="action-investment">Investimento (R$)</Label>
                <Input id="action-investment" type="number" step="any" min={0} value={form.investmentBRL} onChange={e => setForm(f => ({ ...f, investmentBRL: Number(e.target.value) }))} />
              </div>
              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? "Salvando…" : editingId ? "Salvar alterações" : "Adicionar ação"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>}
      </CardHeader>
      <CardContent>
        {actions.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">Nenhuma ação cadastrada.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {actions.map(action => {
              const status = statusConfig[action.status] ?? statusConfig.planejada;
              const late = action.status !== "concluída" && /^\d{4}-/.test(action.deadline) && action.deadline < todayIso();
              const StatusIcon = status.icon;
              return (
                <div key={action.id} className="rounded-lg border p-4 flex flex-col gap-3 hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-display font-semibold text-sm leading-tight">{action.title}</h4>
                    <Badge variant="outline" className={`shrink-0 text-xs ${status.className}`}>
                      <StatusIcon className="h-3 w-3 mr-1" />
                      {status.label}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{action.description}</p>
                  <div className="mt-auto space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Escopo {action.scope}</span>
                      <span className="font-semibold text-primary">-{action.estimatedReduction.toLocaleString("pt-BR")} tCO₂e</span>
                    </div>
                    {action.investmentBRL > 0 && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <DollarSign className="h-3 w-3" />
                        R$ {action.investmentBRL.toLocaleString("pt-BR")}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground border-t pt-2">
                    <span>{action.responsible}{action.deadline && <span className={`block ${late ? "font-medium text-destructive" : ""}`}>Prazo: {formatDateOnly(action.deadline)}{late ? " (vencido)" : ""}</span>}</span>
                    {canWrite && <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Editar ${action.title}`} onClick={() => handleEdit(action)}><Pencil className="h-3.5 w-3.5" /></Button>
                      <ConfirmDelete name={action.title} onConfirm={async () => { if (await onRemove(action.id)) toast({ title: "Ação cancelada" }); }} />
                    </div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
