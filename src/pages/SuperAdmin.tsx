import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useOrganization } from "@/contexts/OrganizationContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, Crown, Trash2, ArrowRight } from "lucide-react";

interface OrgRow {
  id: string;
  name: string;
  cnpj: string;
  sector: string;
  created_at: string;
  member_count?: number;
}

export default function SuperAdmin() {
  const navigate = useNavigate();
  const { setCurrentOrg, refreshOrgs } = useOrganization();
  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data: orgsData } = await supabase.from("organizations").select("*").order("created_at", { ascending: false });
    const { data: members } = await supabase.from("organization_members").select("organization_id");
    const counts = new Map<string, number>();
    (members || []).forEach(m => counts.set(m.organization_id, (counts.get(m.organization_id) || 0) + 1));
    setOrgs((orgsData || []).map(o => ({ ...o, member_count: counts.get(o.id) || 0 })));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleEnter = (orgId: string) => {
    setCurrentOrg(orgId);
    navigate("/");
  };

  const handleDelete = async (orgId: string) => {
    if (!confirm("Excluir esta empresa e TODOS os dados associados? Esta ação não pode ser desfeita.")) return;
    const { error } = await supabase.from("organizations").delete().eq("id", orgId);
    if (error) {
      toast({ title: "Erro ao excluir", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Empresa excluída" });
    await refreshOrgs();
    load();
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card/80 sticky top-0 z-10">
        <div className="container py-4 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Crown className="h-5 w-5 text-primary" />
          <div>
            <h1 className="text-lg font-display font-bold">Painel Super Admin</h1>
            <p className="text-xs text-muted-foreground">Gerenciamento global de todas as empresas</p>
          </div>
        </div>
      </header>

      <main className="container py-8 max-w-5xl">
        <Card>
          <CardHeader><CardTitle className="text-base">Empresas cadastradas ({orgs.length})</CardTitle></CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-muted-foreground text-sm py-6 text-center">Carregando...</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>CNPJ</TableHead>
                    <TableHead>Setor</TableHead>
                    <TableHead>Membros</TableHead>
                    <TableHead>Criada em</TableHead>
                    <TableHead className="w-32">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orgs.map(org => (
                    <TableRow key={org.id}>
                      <TableCell className="font-medium">{org.name || "(sem nome)"}</TableCell>
                      <TableCell className="text-xs">{org.cnpj || "—"}</TableCell>
                      <TableCell className="text-xs">{org.sector || "—"}</TableCell>
                      <TableCell><Badge variant="secondary">{org.member_count}</Badge></TableCell>
                      <TableCell className="text-xs text-muted-foreground">{new Date(org.created_at).toLocaleDateString("pt-BR")}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" className="h-8 w-8" title="Acessar" onClick={() => handleEnter(org.id)}>
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" title="Excluir" onClick={() => handleDelete(org.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
