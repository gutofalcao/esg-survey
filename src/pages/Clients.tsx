import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useOrganization, type Organization } from "@/contexts/OrganizationContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Building2, Plus, Search, ArrowLeft, ArrowRight, Users, Pencil, CalendarDays, FileText } from "lucide-react";
import ClientProfileDialog from "@/components/ClientProfileDialog";
import { canManageClient } from "@/lib/clientProfiles";

export default function Clients() {
  const navigate = useNavigate();
  const { organizations, isSuperAdmin, currentOrgId, setCurrentOrg, refreshOrgs } = useOrganization();
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<{ organization?: Organization } | null>(null);
  const query = search.trim().toLocaleLowerCase("pt-BR");
  const visible = organizations.filter(org => [org.name, org.cnpj, org.sector, org.responsible_person].some(value => value.toLocaleLowerCase("pt-BR").includes(query)));
  const openClient = (org: Organization, path: string) => { setCurrentOrg(org.id); navigate(path); };
  return <div className="min-h-screen bg-background">
    <header className="sticky top-0 z-20 border-b bg-card shadow-sm"><div className="container flex flex-wrap items-center justify-between gap-3 py-4"><div className="flex items-center gap-3"><Building2 className="h-6 w-6 text-primary" /><h1 className="font-display text-xl font-bold">Clientes</h1><Badge variant="secondary">{organizations.length}</Badge></div><div className="flex flex-wrap gap-2">{currentOrgId && <Button variant="outline" size="sm" onClick={() => navigate("/")}><ArrowLeft className="mr-2 h-4 w-4" />Voltar ao inventário</Button>}<Button variant="outline" size="sm" onClick={() => navigate("/relatorios")}><FileText className="mr-2 h-4 w-4" />Relatórios</Button><Button size="sm" onClick={() => setDialog({})}><Plus className="mr-2 h-4 w-4" />Novo cliente</Button></div></div></header>
    <main className="container space-y-6 py-6">
      <div className="relative max-w-md"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" aria-label="Buscar clientes" placeholder="Buscar por nome, CNPJ, setor ou responsável" value={search} onChange={e => setSearch(e.target.value)} /></div>
      {visible.length === 0 ? <div className="space-y-3 border-y py-12 text-center"><Building2 className="mx-auto h-8 w-8 text-muted-foreground" /><h2 className="font-semibold">{search ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado"}</h2>{!search && <Button onClick={() => setDialog({})}><Plus className="mr-2 h-4 w-4" />Cadastrar primeiro cliente</Button>}</div> :
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{visible.map(org => <Card key={org.id}><CardContent className="space-y-5 p-5">
          <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="break-words text-lg font-semibold">{org.name}</h2><p className="mt-1 text-xs text-muted-foreground">{org.cnpj ? `CNPJ: ${org.cnpj}` : "CNPJ não informado"}</p></div>{canManageClient(org, isSuperAdmin) && <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={`Editar perfil de ${org.name}`} title="Editar perfil" onClick={() => setDialog({ organization: org })}><Pencil className="h-4 w-4" /></Button>}</div>
          <dl className="space-y-3 text-sm"><div><dt className="text-xs text-muted-foreground">Setor</dt><dd className="break-words">{org.sector || "Não informado"}</dd></div><div><dt className="text-xs text-muted-foreground">Responsável pelo inventário</dt><dd className="break-words">{org.responsible_person || "Não informado"}</dd>{org.responsible_email && <dd className="break-all text-xs text-muted-foreground">{org.responsible_email}</dd>}</div></dl>
          <div className="space-y-2"><p className="flex items-center gap-2 text-xs text-muted-foreground"><CalendarDays className="h-3.5 w-3.5" />Inventários · ano base {org.base_year}</p><div className="flex flex-wrap gap-1.5">{[...org.inventory_years].sort((a, b) => a - b).map(year => <Badge key={year} variant="outline">{year}</Badge>)}</div></div>
          <div className="flex flex-wrap gap-2 border-t pt-4"><Button size="sm" onClick={() => openClient(org, "/")}><ArrowRight className="mr-2 h-4 w-4" />Abrir inventário</Button><Button size="sm" variant="outline" onClick={() => navigate(`/relatorios?cliente=${org.id}`)}><FileText className="mr-2 h-4 w-4" />Relatório</Button>{canManageClient(org, isSuperAdmin) && <Button size="sm" variant="outline" onClick={() => openClient(org, "/org/members?from=clients")}><Users className="mr-2 h-4 w-4" />Convites</Button>}</div>
        </CardContent></Card>)}</div>}
    </main>{dialog && <ClientProfileDialog organization={dialog.organization} onClose={() => setDialog(null)} onSaved={refreshOrgs} />}
  </div>;
}