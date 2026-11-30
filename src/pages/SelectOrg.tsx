import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useOrganization } from "@/contexts/OrganizationContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Building2, Plus, LogOut, ArrowRight, Crown } from "lucide-react";

export default function SelectOrg() {
  const navigate = useNavigate();
  const { organizations, setCurrentOrg, refreshOrgs, signOut, session, isSuperAdmin } = useOrganization();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [creating, setCreating] = useState(false);

  const handleSelect = (orgId: string) => {
    setCurrentOrg(orgId);
    navigate("/", { replace: true });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !session?.user) return;
    setCreating(true);
    const { data, error } = await supabase
      .from("organizations")
      .insert({
        name: name.trim(),
        cnpj: cnpj.trim(),
        created_by: session.user.id,
        responsible_email: session.user.email || "",
        inventory_years: [new Date().getFullYear() - 2, new Date().getFullYear() - 1, new Date().getFullYear()],
        base_year: new Date().getFullYear() - 2,
      })
      .select()
      .single();
    setCreating(false);
    if (error) {
      toast({ title: "Erro ao criar empresa", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Empresa criada com sucesso" });
    setOpen(false);
    setName("");
    setCnpj("");
    await refreshOrgs();
    if (data) {
      setCurrentOrg(data.id);
      navigate("/", { replace: true });
    }
  };

  const ROLE_LABELS: Record<string, string> = {
    owner: "Proprietário",
    admin: "Administrador",
    editor: "Editor",
    viewer: "Visualizador",
  };

  return (
    <div className="min-h-screen bg-background p-4 flex items-center justify-center">
      <div className="max-w-2xl w-full space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 rounded-lg bg-primary items-center justify-center mb-2">
            <Building2 className="h-6 w-6 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-display font-bold">Selecionar Empresa</h1>
          <p className="text-sm text-muted-foreground">
            Escolha a empresa cujo inventário você deseja gerenciar
            {isSuperAdmin && <Badge variant="secondary" className="ml-2 gap-1"><Crown className="h-3 w-3" />Super Admin</Badge>}
          </p>
        </div>

        {organizations.length === 0 && (
          <Card>
            <CardContent className="py-8 text-center space-y-4">
              <Building2 className="h-10 w-10 mx-auto text-muted-foreground" />
              <div>
                <p className="font-medium">Nenhuma empresa associada</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Crie a primeira empresa ou peça um convite ao administrador.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-3">
          {organizations.map(org => (
            <Card key={org.id} className="hover:border-primary transition cursor-pointer" onClick={() => handleSelect(org.id)}>
              <CardContent className="py-4 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-medium truncate">{org.name || "(sem nome)"}</h3>
                    {org.role && <Badge variant="outline" className="text-[10px]">{ROLE_LABELS[org.role]}</Badge>}
                  </div>
                  {org.cnpj && <p className="text-xs text-muted-foreground mt-0.5">CNPJ: {org.cnpj}</p>}
                  {org.sector && <p className="text-xs text-muted-foreground">{org.sector}</p>}
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button variant="outline" onClick={() => navigate("/clientes")}><Building2 className="mr-2 h-4 w-4" />Clientes</Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2"><Plus className="h-4 w-4" />Nova Empresa</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Criar Nova Empresa</DialogTitle>
                <CardDescription>Você será o proprietário e poderá convidar outras pessoas depois.</CardDescription>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-2">
                  <Label>Nome da Empresa *</Label>
                  <Input value={name} onChange={e => setName(e.target.value)} required placeholder="Ex: Acme Industrial Ltda" />
                </div>
                <div className="space-y-2">
                  <Label>CNPJ (opcional)</Label>
                  <Input value={cnpj} onChange={e => setCnpj(e.target.value)} placeholder="00.000.000/0001-00" />
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={creating}>{creating ? "Criando..." : "Criar"}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {isSuperAdmin && (
            <Button variant="outline" className="gap-2" onClick={() => navigate("/admin")}>
              <Crown className="h-4 w-4" />Painel Admin
            </Button>
          )}
          <Button variant="ghost" className="gap-2" onClick={async () => { await signOut(); navigate("/auth"); }}>
            <LogOut className="h-4 w-4" />Sair
          </Button>
        </div>
      </div>
    </div>
  );
}
