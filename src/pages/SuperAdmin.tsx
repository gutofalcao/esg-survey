import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useOrganization } from "@/contexts/OrganizationContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, Crown, ArrowRight, ShieldPlus, ShieldOff, Building2, Database, Cloud, Activity, History } from "lucide-react";
import ConfirmDelete from "@/components/ConfirmDelete";
import { fetchAll } from "@/lib/fetchAll";
import { sourceTotals } from "@/lib/adminTotals";
import ReferenceDataManager from "@/components/admin/ReferenceDataManager";

interface AuditRow {
  id: string;
  action: string;
  target_type: string;
  target_id: string | null;
  target_label: string | null;
  actor_email: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

const ACTION_LABELS: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  promote_super_admin: { label: "Promoção a Super Admin", variant: "default" },
  demote_super_admin: { label: "Rebaixamento de Super Admin", variant: "secondary" },
  delete_organization: { label: "Exclusão de empresa", variant: "destructive" },
  create_organization: { label: "Criação de empresa", variant: "default" },
  add_member: { label: "Adição de membro", variant: "default" },
  change_member_role: { label: "Mudança de papel", variant: "secondary" },
  remove_member: { label: "Remoção de membro", variant: "destructive" },
  create_reference: { label: "Base de cálculo criada", variant: "default" },
  update_reference: { label: "Base de cálculo atualizada", variant: "secondary" },
  delete_reference: { label: "Base de cálculo removida", variant: "destructive" },
  create: { label: "Criação", variant: "default" },
  update: { label: "Alteração", variant: "secondary" },
  cancel: { label: "Cancelamento", variant: "destructive" },
  restore: { label: "Reativação", variant: "secondary" },
  revoke: { label: "Revogação de convite", variant: "destructive" },
  delete: { label: "Exclusão", variant: "destructive" },
};

interface OrgRow {
  id: string;
  name: string;
  cnpj: string;
  sector: string;
  created_at: string;
  member_count?: number;
  source_count?: number;
  total_emissions?: number; // tCO₂e do último ano com dados
  emissions_year?: number | null;
  last_activity?: string | null;
}

/** Resumo legível: em alterações, só os campos que mudaram; valores longos ficam na trilha da empresa. */
function auditDetails(details: Record<string, unknown>): string {
  const show = (value: unknown) => value === null || value === "" ? "vazio" : typeof value === "object" ? "(dados)" : String(value).slice(0, 60);
  const changes = details?.alteracoes;
  if (changes && typeof changes === "object") {
    return Object.entries(changes as Record<string, { de: unknown; para: unknown }>).map(([field, c]) => `${field}: ${show(c.de)} → ${show(c.para)}`).join(" · ");
  }
  return Object.entries(details ?? {}).filter(([, v]) => v !== null && v !== "" && typeof v !== "object").map(([k, v]) => `${k}: ${show(v)}`).join(" · ");
}

const fmtNum = (n: number) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

interface AdminRow {
  id: string;
  user_id: string;
  email: string;
  created_at: string;
}

export default function SuperAdmin() {
  const navigate = useNavigate();
  const { setCurrentOrg, refreshOrgs } = useOrganization();
  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [adminsLoading, setAdminsLoading] = useState(true);
  const [promoteEmail, setPromoteEmail] = useState("");
  const [promoting, setPromoting] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [orgRows, members, sources] = await Promise.all([
        fetchAll((from, to) => supabase.from("organizations").select("*").order("created_at", { ascending: false }).order("id").range(from, to)),
        fetchAll((from, to) => supabase.from("organization_members").select("organization_id").order("id").range(from, to)),
        fetchAll((from, to) => supabase.from("emission_sources").select("organization_id, years, is_biomass, updated_at").is("deleted_at", null).order("id").range(from, to)),
      ]);
      const counts = new Map<string, number>();
      members.forEach(m => counts.set(m.organization_id, (counts.get(m.organization_id) ?? 0) + 1));
      const totals = sourceTotals(sources);
      setOrgs(orgRows.filter(o => !o.deleted_at).map(o => {
        const total = totals.get(o.id);
        return {
          ...o, member_count: counts.get(o.id) ?? 0, source_count: total?.count ?? 0,
          total_emissions: total?.emission ?? 0, emissions_year: total?.year ?? null, last_activity: total?.lastActivity ?? o.updated_at,
        };
      }));
      setLoadError(false);
    } catch (error) {
      console.error("Error loading admin panel:", error);
      setLoadError(true);
    }
    setLoading(false);
  };

  const loadAdmins = async () => {
    setAdminsLoading(true);
    const { data, error } = await supabase.functions.invoke("manage-super-admin", { body: { action: "list" } });
    if (!error && data?.admins) setAdmins(data.admins as AdminRow[]);
    else toast({ title: "Não foi possível listar os super administradores", variant: "destructive" });
    setAdminsLoading(false);
  };

  const loadLogs = async () => {
    setLogsLoading(true);
    const { data } = await supabase
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    setLogs((data || []) as AuditRow[]);
    setLogsLoading(false);
  };

  useEffect(() => {
    load();
    loadAdmins();
    loadLogs();
    supabase.auth.getUser().then(({ data }) => setCurrentUserId(data.user?.id ?? null));
  }, []);

  const handleEnter = (orgId: string) => {
    setCurrentOrg(orgId);
    navigate("/");
  };

  const handleDelete = async (orgId: string) => {
    const { error } = await supabase.rpc("cancel_organization", { _org_id: orgId });
    if (error) {
      toast({ title: "Empresa não cancelada", description: error.code === "P0001" ? error.message : "Tente novamente em instantes.", variant: "destructive" });
      return;
    }
    toast({ title: "Empresa cancelada" });
    await refreshOrgs();
    load();
    loadLogs();
  };

  const handlePromote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoteEmail.trim()) return;
    setPromoting(true);
    const { data, error } = await supabase.functions.invoke("manage-super-admin", {
      body: { action: "promote", email: promoteEmail.trim() },
    });
    setPromoting(false);
    if (error || data?.error) {
      toast({ title: "Erro ao promover", description: data?.error || error?.message, variant: "destructive" });
      return;
    }
    toast({ title: "Usuário promovido a Super Admin" });
    setPromoteEmail("");
    loadAdmins();
    loadLogs();
  };

  const handleDemote = async (email: string) => {
    const { data, error } = await supabase.functions.invoke("manage-super-admin", {
      body: { action: "demote", email },
    });
    if (error || data?.error) {
      toast({ title: "Erro ao rebaixar", description: data?.error || error?.message, variant: "destructive" });
      return;
    }
    toast({ title: "Privilégios removidos" });
    loadAdmins();
    loadLogs();
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card/80 sticky top-0 z-10">
        <div className="container py-4 flex items-center gap-3">
          <Button variant="ghost" size="icon" aria-label="Voltar" onClick={() => navigate("/")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Crown className="h-5 w-5 text-primary" />
          <div>
            <h1 className="text-lg font-display font-bold">Painel Super Admin</h1>
            <p className="text-xs text-muted-foreground">Gerenciamento global de todas as empresas</p>
          </div>
        </div>
      </header>

      <main className="container py-8 max-w-5xl space-y-6">
        {/* KPIs globais */}
        {(() => {
          const totalEmissions = orgs.reduce((s, o) => s + (o.total_emissions || 0), 0);
          const totalSources = orgs.reduce((s, o) => s + (o.source_count || 0), 0);
          const totalMembers = orgs.reduce((s, o) => s + (o.member_count || 0), 0);
          const kpis = [
            { label: "Empresas", value: orgs.length.toString(), Icon: Building2 },
            { label: "Fontes cadastradas", value: fmtNum(totalSources), Icon: Database },
            { label: "Emissões no último ano de cada empresa (tCO₂e)", value: fmtNum(totalEmissions), Icon: Cloud },
            { label: "Membros ativos", value: fmtNum(totalMembers), Icon: Activity },
          ];
          return (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {kpis.map(k => (
                <Card key={k.label}>
                  <CardContent className="pt-5 pb-4">
                    <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
                      <k.Icon className="h-3.5 w-3.5" />{k.label}
                    </div>
                    <div className="text-xl font-bold font-display">{k.value}</div>
                  </CardContent>
                </Card>
              ))}
            </div>
          );
        })()}

        <Card>
          <CardHeader><CardTitle className="text-base">Empresas cadastradas ({orgs.length})</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            {loadError ? (
              <p role="alert" className="py-6 text-center text-sm text-destructive">Não foi possível carregar as empresas. <Button variant="link" className="h-auto p-0" onClick={load}>Tentar novamente</Button></p>
            ) : loading ? (
              <p className="text-muted-foreground text-sm py-6 text-center">Carregando...</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Setor</TableHead>
                    <TableHead className="text-right">Membros</TableHead>
                    <TableHead className="text-right">Fontes</TableHead>
                    <TableHead className="text-right">tCO₂e (último ano)</TableHead>
                    <TableHead>Última atividade</TableHead>
                    <TableHead className="w-24">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orgs.map(org => (
                    <TableRow key={org.id}>
                      <TableCell className="font-medium">
                        {org.name || "(sem nome)"}
                        {org.cnpj && <div className="text-[10px] text-muted-foreground font-mono">{org.cnpj}</div>}
                      </TableCell>
                      <TableCell className="text-xs">{org.sector || "—"}</TableCell>
                      <TableCell className="text-right"><Badge variant="secondary">{org.member_count}</Badge></TableCell>
                      <TableCell className="text-right"><Badge variant="outline">{org.source_count}</Badge></TableCell>
                      <TableCell className="text-right font-mono text-xs">{org.emissions_year ? <>{fmtNum(org.total_emissions ?? 0)}<div className="text-[10px] text-muted-foreground">{org.emissions_year}</div></> : "—"}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {org.last_activity ? new Date(org.last_activity).toLocaleDateString("pt-BR") : "—"}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" className="h-8 w-8" title="Acessar" aria-label={`Acessar ${org.name}`} onClick={() => handleEnter(org.id)}>
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                          <ConfirmDelete name={org.name || "Empresa sem nome"} title="Cancelar esta empresa?" confirmLabel="Cancelar empresa"
                            description="sai do acesso de todos os membros e os convites pendentes são revogados. O inventário fica guardado para auditoria." onConfirm={() => handleDelete(org.id)} />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Crown className="h-4 w-4 text-primary" /> Super Administradores ({admins.length})
            </CardTitle>
            <CardDescription>
              Promova ou rebaixe usuários globais. O usuário precisa ter feito login pelo menos uma vez no sistema.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handlePromote} className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="promote-email" className="text-xs">E-mail do usuário</Label>
                <Input id="promote-email"
                  type="email"
                  value={promoteEmail}
                  onChange={e => setPromoteEmail(e.target.value)}
                  placeholder="usuario@empresa.com"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <span aria-hidden className="block h-4" />
                <Button type="submit" disabled={promoting} className="gap-2 w-full sm:w-auto">
                  <ShieldPlus className="h-4 w-4" />{promoting ? "Promovendo..." : "Promover"}
                </Button>
              </div>
            </form>

            {adminsLoading ? (
              <p className="text-muted-foreground text-sm py-4 text-center">Carregando administradores...</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>E-mail</TableHead>
                    <TableHead>Promovido em</TableHead>
                    <TableHead className="w-20">Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {admins.map(a => (
                    <TableRow key={a.id}>
                      <TableCell className="text-sm">
                        {a.email}
                        {a.user_id === currentUserId && <Badge variant="secondary" className="ml-2 text-[10px]">Você</Badge>}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(a.created_at).toLocaleDateString("pt-BR")}
                      </TableCell>
                      <TableCell>
                        {a.user_id !== currentUserId && (
                          <ConfirmDelete name={a.email} title="Remover super administrador?" confirmLabel="Remover privilégios"
                            description="deixa de acessar o painel e as empresas em que não é membro." onConfirm={() => handleDemote(a.email)}><ShieldOff className="h-4 w-4" /></ConfirmDelete>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {admins.length === 0 && (
                    <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground text-sm py-6">Nenhum super admin cadastrado.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <ReferenceDataManager />

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <History className="h-4 w-4 text-primary" /> Log de auditoria
            </CardTitle>
            <CardDescription>
              Últimos 100 eventos de todas as empresas e das bases de cálculo. Visível apenas a Super Admins.
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {logsLoading ? (
              <p className="text-muted-foreground text-sm py-4 text-center">Carregando...</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Quando</TableHead>
                    <TableHead>Ação</TableHead>
                    <TableHead>Alvo</TableHead>
                    <TableHead>Por</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map(l => {
                    const meta = ACTION_LABELS[l.action] ?? { label: l.action, variant: "outline" as const };
                    const detailsText = auditDetails(l.details);
                    return (
                      <TableRow key={l.id}>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {new Date(l.created_at).toLocaleString("pt-BR")}
                        </TableCell>
                        <TableCell>
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="font-medium">{l.target_label || l.target_id || "—"}</div>
                          {detailsText && <div className="text-muted-foreground text-[10px]">{detailsText}</div>}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {l.actor_email || "—"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {logs.length === 0 && (
                    <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground text-sm py-6">Nenhum evento registrado ainda.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
