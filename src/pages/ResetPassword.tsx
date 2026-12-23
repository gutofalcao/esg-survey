import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, MIN_PASSWORD_LENGTH } from "@/lib/authErrors";

export default function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"checking" | "ready" | "invalid">("checking");

  useEffect(() => {
    // O evento do link pode ocorrer antes desta tela abrir, então a sessão já criada também vale.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setStatus("ready");
    });
    supabase.auth.getSession()
      .then(({ data: { session } }) => setStatus(session ? "ready" : "invalid"))
      .catch(() => setStatus("invalid"));
    return () => subscription.unsubscribe();
  }, []);

  const handleReset = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (error) {
      toast({ title: "Senha não alterada", description: authErrorMessage(error), variant: "destructive" });
      return;
    }
    toast({ title: "Senha atualizada" });
    navigate("/", { replace: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader><CardTitle>Redefinir senha</CardTitle></CardHeader>
        <CardContent>
          {status === "checking" && <p className="text-center text-muted-foreground">Verificando o link…</p>}
          {status === "invalid" && (
            <div role="alert" className="space-y-4">
              <p className="text-sm text-muted-foreground">Este link expirou ou já foi usado. Peça um novo em “Esqueci minha senha”.</p>
              <Button asChild className="w-full"><Link to="/auth">Voltar para a entrada</Link></Button>
            </div>
          )}
          {status === "ready" && (
            <form onSubmit={handleReset} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-password">Nova senha</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input id="new-password" type="password" autoComplete="new-password" placeholder={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`} className="pl-9" value={password} onChange={e => setPassword(e.target.value)} required minLength={MIN_PASSWORD_LENGTH} />
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={saving}>{saving ? "Salvando…" : "Salvar nova senha"}</Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
