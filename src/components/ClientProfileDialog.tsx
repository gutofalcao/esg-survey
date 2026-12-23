import { useState } from "react";
import type { Organization } from "@/contexts/OrganizationContext";
import { useOrganization } from "@/contexts/OrganizationContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ALL_YEARS, CONSOLIDATION_LABELS } from "@/data/ghgData";
import { createOrganization } from "@/lib/createOrganization";
import { clientProfileSchema, type ClientProfile } from "@/lib/clientProfiles";
import { toast } from "@/hooks/use-toast";
import { Save, X } from "lucide-react";

export default function ClientProfileDialog({ organization, onClose, onSaved }: { organization?: Organization; onClose: () => void; onSaved: () => Promise<void> }) {
  const { session } = useOrganization();
  const year = new Date().getFullYear();
  const [profile, setProfile] = useState<ClientProfile>(() => ({
    name: organization?.name ?? "", cnpj: organization?.cnpj ?? "", sector: organization?.sector ?? "",
    responsible_person: organization?.responsible_person ?? "", responsible_email: organization?.responsible_email ?? "",
    consolidation_approach: organization?.consolidation_approach === "controle_financeiro" ? "controle_financeiro" : organization?.consolidation_approach === "participacao_societaria" ? "participacao_societaria" : "controle_operacional",
    base_year: organization?.base_year ?? year, inventory_years: organization?.inventory_years?.length ? [...organization.inventory_years] : [year],
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const years = [...profile.inventory_years].sort((a, b) => a - b);
  const update = (field: keyof ClientProfile, value: string) => setProfile(p => ({ ...p, [field]: value }));
  async function save(event: React.FormEvent) {
    event.preventDefault();
    const parsed = clientProfileSchema.safeParse(profile);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Confira os dados do cliente."); return; }
    if (!session?.user || saving) return;
    setSaving(true); setError(null);
    try {
      const payload = { ...parsed.data, inventory_years: [...new Set(parsed.data.inventory_years)].sort((a, b) => a - b) };
      const saved = organization
        ? !(await supabase.from("organizations").update(payload).eq("id", organization.id).select("id").single()).error
        : !!(await createOrganization(payload, session.user.id));
      if (!saved) { setError("Não foi possível salvar o cliente. Confira sua permissão e tente novamente."); return; }
      await onSaved();
      toast({ title: organization ? "Perfil atualizado" : "Cliente cadastrado", description: organization ? "Os dados do cliente foram salvos." : "O inventário está pronto para receber lançamentos." });
      onClose();
    } catch { setError("Não foi possível salvar o cliente. Tente novamente."); }
    finally { setSaving(false); }
  }
  return <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>{organization ? "Editar perfil do cliente" : "Novo cliente"}</DialogTitle><DialogDescription>{organization ? organization.name : "Dados da empresa e período do inventário."}</DialogDescription></DialogHeader>
    <form onSubmit={save} className="space-y-5"><fieldset disabled={saving} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">{([
        ["name", "Nome do cliente", "text", true], ["cnpj", "CNPJ", "text", false], ["sector", "Setor de atuação", "text", false], ["responsible_person", "Responsável pelo inventário", "text", false], ["responsible_email", "E-mail do responsável", "email", false],
      ] as const).map(([field, label, type, required]) => <div key={field} className="space-y-2"><Label htmlFor={`client-${field}`}>{label}{required ? " *" : ""}</Label><Input id={`client-${field}`} type={type} required={required} value={profile[field]} onChange={e => update(field, e.target.value)} /></div>)}
        <div className="space-y-2"><Label htmlFor="client-approach">Abordagem de consolidação</Label><Select value={profile.consolidation_approach} onValueChange={v => setProfile(p => ({ ...p, consolidation_approach: v as ClientProfile["consolidation_approach"] }))}><SelectTrigger id="client-approach"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(CONSOLIDATION_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
      </div>
      <div className="space-y-3 border-t pt-4"><Label>Anos do inventário</Label><div className="flex flex-wrap gap-2">{years.map(y => <Badge variant="secondary" key={y} className="gap-1">{y}<Button type="button" variant="ghost" size="icon" className="h-5 w-5" disabled={years.length === 1} aria-label={`Remover ano ${y}`} onClick={() => setProfile(p => { const next = p.inventory_years.filter(v => v !== y); return { ...p, inventory_years: next, base_year: next.includes(p.base_year) ? p.base_year : next[0] }; })}><X className="h-3 w-3" /></Button></Badge>)}</div>
        <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="client-add-year">Adicionar ano</Label><Select value="" onValueChange={v => setProfile(p => ({ ...p, inventory_years: [...new Set([...p.inventory_years, Number(v)])] }))}><SelectTrigger id="client-add-year"><SelectValue placeholder="Selecionar ano" /></SelectTrigger><SelectContent>{ALL_YEARS.filter(y => !years.includes(y)).map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2"><Label htmlFor="client-base-year">Ano base</Label><Select value={String(profile.base_year)} onValueChange={v => setProfile(p => ({ ...p, base_year: Number(v) }))}><SelectTrigger id="client-base-year"><SelectValue /></SelectTrigger><SelectContent>{years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent></Select></div></div>
      </div>
    </fieldset>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<DialogFooter><Button type="button" variant="outline" disabled={saving} onClick={onClose}>Cancelar</Button><Button type="submit" disabled={saving}><Save className="mr-2 h-4 w-4" />{saving ? "Salvando…" : organization ? "Salvar perfil" : "Cadastrar cliente"}</Button></DialogFooter></form>
  </DialogContent></Dialog>;
}