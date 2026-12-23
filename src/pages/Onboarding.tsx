import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useOrganization } from "@/contexts/OrganizationContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ALL_YEARS } from "@/data/ghgData";
import { clientProfileSchema, type ClientProfile } from "@/lib/clientProfiles";
import { toast } from "@/hooks/use-toast";
import { ArrowRight, Leaf, LogOut, X } from "lucide-react";

const FIELDS = [
  ["name", "Nome da empresa", "text", true],
  ["cnpj", "CNPJ", "text", false],
  ["sector", "Setor de atuação", "text", false],
  ["responsible_person", "Responsável pelo inventário", "text", false],
  ["responsible_email", "E-mail do responsável", "email", false],
] as const;

export default function Onboarding() {
  const navigate = useNavigate();
  const { session, organizations, refreshOrgs, setCurrentOrg, signOut } = useOrganization();
  const previousYear = new Date().getFullYear() - 1;
  const [profile, setProfile] = useState<ClientProfile>(() => ({
    name: "", cnpj: "", sector: "", responsible_person: "", responsible_email: session?.user.email ?? "",
    consolidation_approach: "controle_operacional", base_year: previousYear, inventory_years: [previousYear],
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Quem já pertence a uma empresa não repete o cadastro inicial.
  if (organizations.length > 0) return <Navigate to="/" replace />;

  const years = [...profile.inventory_years].sort((a, b) => a - b);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const parsed = clientProfileSchema.safeParse(profile);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Confira os dados da empresa."); return; }
    if (!session?.user || saving) return;
    setSaving(true); setError(null);
    try {
      const payload = { ...parsed.data, inventory_years: [...new Set(parsed.data.inventory_years)].sort((a, b) => a - b) };
      const { data, error: insertError } = await supabase.from("organizations").insert({ ...payload, created_by: session.user.id }).select("id").single();
      if (insertError || !data) { setError("Não foi possível cadastrar a empresa. Tente novamente."); return; }
      setCurrentOrg(data.id);
      await refreshOrgs();
      toast({ title: "Empresa cadastrada", description: "O inventário está pronto para receber os primeiros lançamentos." });
      navigate("/", { replace: true });
    } catch { setError("Não foi possível cadastrar a empresa. Tente novamente."); }
    finally { setSaving(false); }
  }

  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="space-y-2 text-center">
          <Leaf className="mx-auto h-10 w-10 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Vamos cadastrar a sua empresa</h1>
          <p className="text-muted-foreground">Com estes dados o inventário já fica pronto para os primeiros lançamentos. Tudo pode ser ajustado depois.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Dados da empresa</CardTitle>
            <CardDescription>Você será o proprietário e poderá convidar outras pessoas depois.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={save} className="space-y-6">
              <fieldset disabled={saving} className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  {FIELDS.map(([field, label, type, required]) => (
                    <div key={field} className={`space-y-2 ${field === "name" ? "sm:col-span-2" : ""}`}>
                      <Label htmlFor={`onboarding-${field}`}>{label}{required ? " *" : ""}</Label>
                      <Input id={`onboarding-${field}`} type={type} required={required} value={profile[field]} onChange={e => setProfile(p => ({ ...p, [field]: e.target.value }))} />
                    </div>
                  ))}
                </div>

                <div className="space-y-3 border-t pt-5">
                  <div>
                    <Label>Anos do inventário</Label>
                    <p className="text-sm text-muted-foreground">Escolha os anos que deseja reportar. O ano base é a referência das comparações.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {years.map(y => (
                      <Badge variant="secondary" key={y} className="gap-1">
                        {y}
                        <Button type="button" variant="ghost" size="icon" className="h-5 w-5" disabled={years.length === 1} aria-label={`Remover ano ${y}`}
                          onClick={() => setProfile(p => { const next = p.inventory_years.filter(v => v !== y); return { ...p, inventory_years: next, base_year: next.includes(p.base_year) ? p.base_year : next[0] }; })}>
                          <X className="h-3 w-3" />
                        </Button>
                      </Badge>
                    ))}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="onboarding-add-year">Adicionar ano</Label>
                      <Select value="" onValueChange={v => setProfile(p => ({ ...p, inventory_years: [...new Set([...p.inventory_years, Number(v)])] }))}>
                        <SelectTrigger id="onboarding-add-year"><SelectValue placeholder="Selecionar ano" /></SelectTrigger>
                        <SelectContent>{ALL_YEARS.filter(y => !years.includes(y)).map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="onboarding-base-year">Ano base</Label>
                      <Select value={String(profile.base_year)} onValueChange={v => setProfile(p => ({ ...p, base_year: Number(v) }))}>
                        <SelectTrigger id="onboarding-base-year"><SelectValue /></SelectTrigger>
                        <SelectContent>{years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </fieldset>

              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

              <Button type="submit" size="lg" className="w-full" disabled={saving}>
                {saving ? "Cadastrando…" : <>Cadastrar empresa e abrir o inventário<ArrowRight className="ml-2 h-4 w-4" /></>}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-3 text-center text-sm text-muted-foreground">
          <p>Recebeu um convite de outra empresa? Abra novamente o link do convite para entrar nela, sem criar um novo cadastro.</p>
          <Button variant="ghost" size="sm" onClick={async () => { await signOut(); navigate("/", { replace: true }); }}>
            <LogOut className="mr-2 h-4 w-4" />Sair
          </Button>
        </div>
      </div>
    </div>
  );
}
