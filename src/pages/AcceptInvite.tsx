import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useOrganization } from "@/contexts/OrganizationContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { Mail, CheckCircle2, XCircle } from "lucide-react";

export default function AcceptInvite() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { session, refreshOrgs, setCurrentOrg } = useOrganization();
  const [status, setStatus] = useState<"loading" | "ready" | "accepted" | "error">("loading");
  const [error, setError] = useState<string>("");
  const [invitation, setInvitation] = useState<any>(null);

  useEffect(() => {
    async function loadInvite() {
      if (!token) { setStatus("error"); setError("Token inválido"); return; }
      // Anyone can read their own invite via RLS (policy uses jwt email match) — but for unauth we use a separate select that may fail without session
      if (!session) {
        setStatus("ready"); // will prompt login
        return;
      }
      const { data, error } = await supabase
        .from("organization_invitations")
        .select("id, email, role, expires_at, accepted_at, organizations!inner(name)")
        .eq("token", token)
        .maybeSingle();
      if (error || !data) {
        setStatus("error");
        setError("Convite não encontrado ou seu e-mail logado não corresponde ao convite.");
        return;
      }
      setInvitation(data);
      setStatus("ready");
    }
    loadInvite();
  }, [token, session]);

  const handleAccept = async () => {
    if (!token) return;
    const { data, error } = await supabase.rpc("accept_invitation", { _token: token });
    if (error) {
      toast({ title: "Erro ao aceitar convite", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Convite aceito!", description: "Você agora faz parte da empresa." });
    setStatus("accepted");
    await refreshOrgs();
    if (data) setCurrentOrg(data as string);
    setTimeout(() => navigate("/", { replace: true }), 1200);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="max-w-md w-full">
        <CardHeader className="text-center">
          <div className="inline-flex h-12 w-12 rounded-lg bg-primary items-center justify-center mb-2 mx-auto">
            <Mail className="h-6 w-6 text-primary-foreground" />
          </div>
          <CardTitle>Convite para Empresa</CardTitle>
          <CardDescription>
            {!session ? "Faça login para aceitar o convite" : invitation ? `Você foi convidado para ${invitation.organizations.name}` : "Verificando convite..."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {status === "error" && (
            <div className="text-center space-y-3">
              <XCircle className="h-10 w-10 text-destructive mx-auto" />
              <p className="text-sm text-destructive">{error}</p>
              <Button variant="outline" onClick={() => navigate("/")}>Ir para o início</Button>
            </div>
          )}

          {status === "ready" && !session && (
            <Button className="w-full" onClick={() => navigate(`/auth?redirect=/invite/${token}`)}>
              Fazer login para aceitar
            </Button>
          )}

          {status === "ready" && session && invitation && (
            <div className="space-y-3">
              <div className="text-sm space-y-1 bg-muted/40 rounded-lg p-3">
                <div><span className="text-muted-foreground">E-mail:</span> {invitation.email}</div>
                <div><span className="text-muted-foreground">Papel:</span> {invitation.role}</div>
                <div><span className="text-muted-foreground">Expira em:</span> {new Date(invitation.expires_at).toLocaleDateString("pt-BR")}</div>
              </div>
              <Button className="w-full gap-2" onClick={handleAccept}>
                <CheckCircle2 className="h-4 w-4" />Aceitar convite
              </Button>
            </div>
          )}

          {status === "accepted" && (
            <div className="text-center space-y-2">
              <CheckCircle2 className="h-10 w-10 text-primary mx-auto" />
              <p className="text-sm">Convite aceito! Redirecionando...</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
