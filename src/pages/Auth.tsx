import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { authErrorMessage, MIN_PASSWORD_LENGTH } from "@/lib/authErrors";
import { rememberPostAuthPath, safeRedirectPath, takePostAuthPath } from "@/lib/entryRoute";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { LEGAL_VERSION } from "@/data/legalDocuments";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { Leaf, Mail, Lock } from "lucide-react";

const acceptance = () => ({ terms_version: LEGAL_VERSION, terms_accepted_at: new Date().toISOString() });
const GOOGLE_ACCEPTANCE_KEY = "ghg.googleTermsAcceptance";

/** Guarda na conta criada pelo Google o aceite marcado antes de ir ao provedor. */
function recordGoogleAcceptance(metadata: Record<string, unknown> | undefined) {
  const saved = sessionStorage.getItem(GOOGLE_ACCEPTANCE_KEY);
  sessionStorage.removeItem(GOOGLE_ACCEPTANCE_KEY);
  if (saved && !metadata?.terms_version) {
    supabase.auth.updateUser({ data: JSON.parse(saved) }).then(({ error }) => { if (error) console.error("Terms acceptance not recorded:", error); });
  }
}

export default function Auth() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [accepted, setAccepted] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const mode = searchParams.get("modo") === "cadastro" ? "signup" : "login";
  // Return path (an invitation link, for example) kept across the sign-in, including the Google round trip.
  const redirectPath = safeRedirectPath(searchParams.get("redirect"));

  useEffect(() => {
    if (redirectPath) rememberPostAuthPath(redirectPath);
    let done = false;
    const proceed = (session: Session) => {
      if (done) return;
      done = true;
      // Fora do callback: chamar a autenticação dentro dele trava a biblioteca.
      setTimeout(() => recordGoogleAcceptance(session.user.user_metadata), 0);
      navigate(takePostAuthPath() ?? "/", { replace: true });
    };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) proceed(session);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) proceed(session);
    });

    return () => subscription.unsubscribe();
  }, [navigate, redirectPath]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      toast({ title: "Erro ao entrar", description: authErrorMessage(error), variant: "destructive" });
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accepted) {
      toast({ title: "Aceite os Termos de Uso e a Política de Privacidade para continuar", variant: "destructive" });
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}${redirectPath ?? "/"}`,
        // Evidence of acceptance kept with the account.
        data: acceptance(),
      },
    });
    setLoading(false);
    if (error) {
      toast({ title: "Erro ao cadastrar", description: authErrorMessage(error), variant: "destructive" });
    } else {
      toast({ title: "Verifique seu e-mail", description: "Enviamos um link de confirmação para seu e-mail." });
    }
  };

  const handleGoogleLogin = async () => {
    // O provedor cria a conta no primeiro acesso, então no cadastro o aceite precisa vir antes.
    if (mode === "signup" && !accepted) {
      toast({ title: "Marque o aceite dos Termos de Uso e da Política de Privacidade para continuar", variant: "destructive" });
      return;
    }
    if (mode === "signup") sessionStorage.setItem(GOOGLE_ACCEPTANCE_KEY, JSON.stringify(acceptance()));
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (result.error) {
      toast({ title: "Erro ao entrar com Google", description: authErrorMessage(result.error), variant: "destructive" });
      return;
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      toast({ title: "Informe seu e-mail", variant: "destructive" });
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      toast({ title: "Erro", description: authErrorMessage(error), variant: "destructive" });
    } else {
      toast({ title: "E-mail enviado", description: "Verifique sua caixa de entrada para redefinir a senha." });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-2">
            <Leaf className="h-10 w-10 text-primary" />
          </div>
          <CardTitle className="text-2xl">Inventário GEE</CardTitle>
          <CardDescription>{mode === "signup" ? "Crie sua conta para cadastrar sua empresa e iniciar o inventário" : "Faça login para acessar o inventário de emissões"}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" className="w-full mb-4" onClick={handleGoogleLogin}>
            <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
            {mode === "signup" ? "Cadastrar com Google" : "Entrar com Google"}
          </Button>

          <div className="relative mb-4">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
            <div className="relative flex justify-center text-xs uppercase"><span className="bg-card px-2 text-muted-foreground">ou</span></div>
          </div>

          <Tabs value={mode} onValueChange={value => setSearchParams(prev => { const next = new URLSearchParams(prev); if (value === "signup") next.set("modo", "cadastro"); else next.delete("modo"); return next; }, { replace: true })}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">Entrar</TabsTrigger>
              <TabsTrigger value="signup">Cadastrar</TabsTrigger>
            </TabsList>
            <TabsContent value="login">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="login-email">E-mail</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input id="login-email" type="email" autoComplete="email" placeholder="seu@email.com" className="pl-9" value={email} onChange={e => setEmail(e.target.value)} required />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="login-password">Senha</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input id="login-password" type="password" autoComplete="current-password" placeholder="••••••••" className="pl-9" value={password} onChange={e => setPassword(e.target.value)} required />
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={loading}>{loading ? "Entrando..." : "Entrar"}</Button>
                <Button type="button" variant="link" className="w-full text-sm" onClick={handleForgotPassword}>Esqueci minha senha</Button>
              </form>
            </TabsContent>
            <TabsContent value="signup">
              <form onSubmit={handleSignup} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signup-email">E-mail</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input id="signup-email" type="email" autoComplete="email" placeholder="seu@email.com" className="pl-9" value={email} onChange={e => setEmail(e.target.value)} required />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password">Senha</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input id="signup-password" type="password" autoComplete="new-password" placeholder="Mínimo 8 caracteres" className="pl-9" value={password} onChange={e => setPassword(e.target.value)} required minLength={MIN_PASSWORD_LENGTH} />
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Checkbox id="signup-terms" className="mt-0.5" checked={accepted} onCheckedChange={value => setAccepted(value === true)} />
                  <Label htmlFor="signup-terms" className="text-sm font-normal leading-snug text-muted-foreground">
                    Li e aceito os <Link to="/termos" target="_blank" className="text-primary underline underline-offset-4">Termos de Uso</Link> e a <Link to="/privacidade" target="_blank" className="text-primary underline underline-offset-4">Política de Privacidade</Link>.
                  </Label>
                </div>
                <Button type="submit" className="w-full" disabled={loading || !accepted}>{loading ? "Cadastrando..." : "Cadastrar"}</Button>
              </form>
            </TabsContent>
          </Tabs>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            O primeiro acesso com o Google cria a sua conta, sujeita aos <Link to="/termos" className="underline underline-offset-4">Termos de Uso</Link> e à <Link to="/privacidade" className="underline underline-offset-4">Política de Privacidade</Link>.
          </p>
          <Button asChild variant="link" className="mt-2 w-full text-sm text-muted-foreground"><Link to="/">Conhecer a plataforma</Link></Button>
        </CardContent>
      </Card>
    </div>
  );
}
