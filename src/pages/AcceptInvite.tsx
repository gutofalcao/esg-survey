import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CheckCircle2, Mail, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useOrganization, type OrgRole } from "@/contexts/OrganizationContext";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { inviteStatus } from "@/lib/invitations";
import { ROLE_LABELS } from "@/lib/roles";

interface Invitation { email: string; role: OrgRole; expires_at: string; company: string | null }

const CLOSED_MESSAGES = {
  aceito: "Este convite já foi usado. Se o acesso não aparecer, peça um novo convite.",
  revogado: "Este convite foi revogado. Peça um novo a quem administra a empresa.",
  expirado: "Este convite expirou. Peça um novo a quem administra a empresa.",
};

export default function AcceptInvite() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { session, loading, refreshOrgs, setCurrentOrg, signOut } = useOrganization();
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const userId = session?.user.id;
  const signInPath = `/auth?redirect=${encodeURIComponent(`/invite/${token}`)}`;

  useEffect(() => {
    if (!token || !userId) return;
    let cancelled = false;
    (async () => {
      // O nome da empresa vem por função própria: quem ainda não é membro não enxerga a empresa.
      const [invite, company] = await Promise.all([
        supabase.from("organization_invitations").select("email, role, expires_at, accepted_at, revoked_at").eq("token", token).maybeSingle(),
        supabase.rpc("invitation_company_name", { _token: token }),
      ]);
      if (cancelled) return;
      if (invite.error) { setError("Não foi possível verificar o convite. Recarregue a página."); return; }
      if (!invite.data) { setError("Convite não encontrado para esta conta. Entre com o mesmo e-mail que recebeu o convite."); return; }
      const status = inviteStatus(invite.data);
      if (status !== "pendente") { setError(CLOSED_MESSAGES[status]); return; }
      setError(null);
      setInvitation({ email: invite.data.email, role: invite.data.role, expires_at: invite.data.expires_at, company: company.data ?? null });
    })();
    return () => { cancelled = true; };
  }, [token, userId]);

  const handleAccept = async () => {
    if (!token) return;
    setAccepting(true);
    const { data, error: failure } = await supabase.rpc("accept_invitation", { _token: token });
    if (failure) {
      setAccepting(false);
      // As recusas da função já vêm em português; as demais são falhas técnicas.
      toast({ title: "Convite não aceito", description: failure.code === "P0001" ? failure.message : "Tente novamente em instantes.", variant: "destructive" });
      return;
    }
    setAccepted(true);
    setCurrentOrg(data);
    await refreshOrgs();
    toast({ title: "Convite aceito", description: "Você agora faz parte da empresa." });
    navigate("/", { replace: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="max-w-md w-full">
        <CardHeader className="text-center">
          <div className="inline-flex h-12 w-12 rounded-lg bg-primary items-center justify-center mb-2 mx-auto">
            <Mail className="h-6 w-6 text-primary-foreground" />
          </div>
          <CardTitle>Convite para empresa</CardTitle>
          <CardDescription>
            {loading ? "Verificando convite…" : !session ? "Entre ou crie sua conta com o e-mail que recebeu o convite"
              : invitation ? `Você foi convidado para ${invitation.company ?? "acompanhar o inventário de uma empresa"}` : error ? "Convite indisponível" : "Verificando convite…"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!loading && !session && (
            <div className="grid gap-2">
              <Button className="w-full" onClick={() => navigate(signInPath)}>Entrar para aceitar</Button>
              <Button variant="outline" className="w-full" onClick={() => navigate(`${signInPath}&modo=cadastro`)}>Criar minha conta</Button>
            </div>
          )}
          {session && error && !accepted && (
            <div role="alert" className="text-center space-y-3">
              <XCircle className="h-10 w-10 text-destructive mx-auto" />
              <p className="text-sm">{error}</p>
              <p className="text-xs text-muted-foreground">Conta aberta: {session.user.email}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="outline" onClick={() => navigate("/")}>Ir para o início</Button>
                <Button variant="outline" onClick={async () => { await signOut(); navigate(signInPath); }}>Entrar com outra conta</Button>
              </div>
            </div>
          )}
          {session && invitation && !error && (
            <div className="space-y-3">
              <dl className="text-sm space-y-1 bg-muted/40 rounded-lg p-3">
                <div><dt className="inline text-muted-foreground">E-mail: </dt><dd className="inline">{invitation.email}</dd></div>
                <div><dt className="inline text-muted-foreground">Papel: </dt><dd className="inline">{ROLE_LABELS[invitation.role]}</dd></div>
                <div><dt className="inline text-muted-foreground">Expira em: </dt><dd className="inline">{new Date(invitation.expires_at).toLocaleDateString("pt-BR")}</dd></div>
              </dl>
              <Button className="w-full gap-2" disabled={accepting} onClick={handleAccept}>
                <CheckCircle2 className="h-4 w-4" />{accepting ? "Aceitando…" : "Aceitar convite"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
