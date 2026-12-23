import { useEffect, useState, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useOrganization, OrgRole } from "@/contexts/OrganizationContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, UserPlus, Copy, Check, RefreshCw, Ban } from "lucide-react";
import { daysUntilExpiry, inviteStatus, newExpiryDate, normalizeEmail, validateInvite } from "@/lib/invitations";
import { ROLE_LABELS } from "@/lib/roles";
import ConfirmDelete from "@/components/ConfirmDelete";
import OrgAuditTrail from "@/components/OrgAuditTrail";

interface Member {
  id: string;
  user_id: string;
  role: OrgRole;
  created_at: string;
  email: string | null;
}

interface Invitation {
  id: string;
  email: string;
  role: OrgRole;
  token: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export default function OrganizationMembers() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnPath = searchParams.get("from") === "clients" ? "/clientes" : "/";
  const { currentOrg, currentOrgId, canManage, session } = useOrganization();
  const [loadError, setLoadError] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<OrgRole>("editor");
  const [inviting, setInviting] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!currentOrgId) return;
    const [memberRows, inviteRows, emails] = await Promise.all([
      supabase.from("organization_members").select("*").eq("organization_id", currentOrgId).order("created_at"),
      supabase.from("organization_invitations").select("*").eq("organization_id", currentOrgId).order("created_at", { ascending: false }),
      supabase.rpc("organization_member_emails", { _org_id: currentOrgId }),
    ]);
    setLoadError(!!memberRows.error || !!inviteRows.error);
    const emailOf = new Map((emails.data ?? []).map(row => [row.user_id, row.email]));
    setMembers((memberRows.data ?? []).map(m => ({ ...m, email: emailOf.get(m.user_id) ?? null })));
    setInvitations(inviteRows.data ?? []);
  }, [currentOrgId]);

  useEffect(() => { load(); }, [load]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrgId || !inviteEmail.trim()) return;
    const problem = validateInvite(inviteEmail, invitations, members.flatMap(m => m.email ? [m.email] : []));
    if (problem) { toast({ title: "Convite não criado", description: problem, variant: "destructive" }); return; }
    setInviting(true);
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("organization_invitations").insert({
      organization_id: currentOrgId,
      email: normalizeEmail(inviteEmail),
      role: inviteRole,
      invited_by: user?.id,
    });
    setInviting(false);
    if (error) {
      toast({ title: "Erro ao criar convite", description: "Confira sua permissão e tente novamente.", variant: "destructive" });
      return;
    }
    toast({ title: "Convite criado", description: "Compartilhe o link de aceitação com a pessoa." });
    setInviteEmail("");
    load();
  };

  // Uma escrita barrada por permissão não gera erro, apenas não altera nenhuma linha.
  const report = (result: { data: unknown[] | null; error: { code?: string; message: string } | null }, failure: string, success: { title: string; description?: string }) => {
    if (result.error || !result.data?.length) {
      toast({ title: failure, description: result.error?.code === "P0001" ? result.error.message : "Confira sua permissão e tente novamente.", variant: "destructive" });
      return;
    }
    toast(success);
    load();
  };

  const handleRoleChange = async (memberId: string, newRole: OrgRole) =>
    report(await supabase.from("organization_members").update({ role: newRole }).eq("id", memberId).select("id"), "Papel não alterado", { title: "Papel atualizado" });

  const handleRemoveMember = async (memberId: string) =>
    report(await supabase.from("organization_members").delete().eq("id", memberId).select("id"), "Membro não removido", { title: "Membro removido" });

  const handleRevokeInvitation = async (id: string) =>
    report(await supabase.from("organization_invitations").update({ revoked_at: new Date().toISOString() }).eq("id", id).select("id"), "Convite não revogado", { title: "Convite revogado", description: "O link deixa de funcionar imediatamente." });

  const handleRenewInvitation = async (id: string) =>
    report(await supabase.from("organization_invitations").update({ expires_at: newExpiryDate() }).eq("id", id).select("id"), "Convite não renovado", { title: "Convite renovado", description: "Válido por mais 14 dias." });

  const copyInviteLink = async (token: string) => {
    const url = `${window.location.origin}/invite/${token}`;
    try { await navigator.clipboard.writeText(url); } catch {
      toast({ title: "Copie o link do convite", description: url });
      return;
    }
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2000);
    toast({ title: "Link copiado", description: "Compartilhe com o convidado" });
  };

  if (!canManage) {
    return (
      <div className="container py-8">
        <p className="text-muted-foreground">Você não tem permissão para gerenciar membros desta empresa.</p>
        <Button variant="ghost" className="mt-4 gap-2" onClick={() => navigate(returnPath)}>
          <ArrowLeft className="h-4 w-4" />Voltar
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card sticky top-0 z-10">
        <div className="container py-4 flex items-center gap-3">
          <Button variant="ghost" size="icon" aria-label={returnPath === "/clientes" ? "Voltar aos clientes" : "Voltar ao inventário"} onClick={() => navigate(returnPath)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-lg font-display font-bold">Membros & Convites</h1>
            <p className="text-xs text-muted-foreground">{currentOrg?.name}</p>
          </div>
        </div>
      </header>

      <main className="container py-8 space-y-6 max-w-4xl">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Convidar nova pessoa</CardTitle>
            <CardDescription>O aplicativo não envia e-mail: depois de criar o convite, copie o link na lista abaixo e mande para a pessoa. Ela precisa entrar com este mesmo e-mail.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 space-y-1.5">
                <Label className="text-xs" htmlFor="invite-email">E-mail</Label>
                <Input id="invite-email" type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="pessoa@empresa.com" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="invite-role" className="text-xs">Papel</Label>
                <Select value={inviteRole} onValueChange={v => setInviteRole(v as OrgRole)}>
                  <SelectTrigger id="invite-role" className="w-[160px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Administrador</SelectItem>
                    <SelectItem value="editor">Editor</SelectItem>
                    <SelectItem value="viewer">Visualizador</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <span aria-hidden className="block h-4" />
                <Button type="submit" disabled={inviting} className="gap-2 w-full sm:w-auto">
                  <UserPlus className="h-4 w-4" />{inviting ? "Criando…" : "Criar convite"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Membros ativos ({members.length})</CardTitle></CardHeader>
          <CardContent>
            {loadError && <p role="alert" className="mb-3 text-sm text-destructive">Não foi possível carregar membros e convites. Recarregue a página.</p>}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pessoa</TableHead>
                  <TableHead>Papel</TableHead>
                  <TableHead>Desde</TableHead>
                  <TableHead className="w-20">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map(m => (
                  <TableRow key={m.id}>
                    <TableCell className="text-sm">{m.email ?? <span className="font-mono text-xs">ID {m.user_id.slice(0, 8)}…</span>}{m.user_id === session?.user.id && <Badge variant="secondary" className="ml-2 text-[10px]">Você</Badge>}</TableCell>
                    <TableCell>
                      {m.role === "owner" ? (
                        <Badge>Proprietário</Badge>
                      ) : (
                        <Select value={m.role} onValueChange={v => handleRoleChange(m.id, v as OrgRole)}>
                          <SelectTrigger aria-label={`Papel de ${m.email ?? "membro"}`} className="w-[140px] h-8 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="admin">Administrador</SelectItem>
                            <SelectItem value="editor">Editor</SelectItem>
                            <SelectItem value="viewer">Visualizador</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(m.created_at).toLocaleDateString("pt-BR")}
                    </TableCell>
                    <TableCell>
                      {m.role !== "owner" && (
                        <ConfirmDelete name={m.email ?? "Membro"} title="Remover esta pessoa?" confirmLabel="Remover acesso"
                          description="perde o acesso a esta empresa imediatamente. Os lançamentos feitos por ela são mantidos." onConfirm={() => handleRemoveMember(m.id)} />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {members.length === 0 && (
                  <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground text-sm py-6">Nenhum membro ainda.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Convites ({invitations.filter(i => inviteStatus(i) === "pendente").length} pendentes)</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Papel</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Expira</TableHead>
                  <TableHead>Link</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invitations.map(inv => {
                  const status = inviteStatus(inv);
                  const pending = status === "pendente";
                  const days = daysUntilExpiry(inv.expires_at);
                  return (
                    <TableRow key={inv.id}>
                      <TableCell className="text-sm">{inv.email}</TableCell>
                      <TableCell><Badge variant="outline">{ROLE_LABELS[inv.role]}</Badge></TableCell>
                      <TableCell>
                        {status === "aceito" ? <Badge variant="secondary">Aceito</Badge> :
                         status === "revogado" ? <Badge variant="outline">Revogado</Badge> :
                         status === "expirado" ? <Badge variant="destructive">Expirado</Badge> :
                         <Badge>Pendente</Badge>}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(inv.expires_at).toLocaleDateString("pt-BR")}
                        {pending && <span className="block">{days === 1 ? "expira em 1 dia" : `expira em ${days} dias`}</span>}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {pending && (
                            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => copyInviteLink(inv.token)} title="Copiar link" aria-label={`Copiar link do convite de ${inv.email}`}>
                              {copiedToken === inv.token ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
                            </Button>
                          )}
                          {(status === "pendente" || status === "expirado") && (
                            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleRenewInvitation(inv.id)} title="Renovar por 14 dias" aria-label="Renovar convite">
                              <RefreshCw className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {(status === "pendente" || status === "expirado") && (
                            <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => handleRevokeInvitation(inv.id)} title="Revogar convite" aria-label="Revogar convite">
                              <Ban className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {invitations.length === 0 && (
                  <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground text-sm py-6">Nenhum convite criado.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {currentOrgId && <OrgAuditTrail organizationId={currentOrgId} />}
      </main>
    </div>
  );
}
