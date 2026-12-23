import { useOrganization } from "@/contexts/OrganizationContext";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Building2, Users, LogOut, Crown, FlaskConical, FileText } from "lucide-react";
import { ROLE_LABELS } from "@/lib/roles";
import { useNavigate } from "react-router-dom";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export default function OrgSwitcher() {
  const navigate = useNavigate();
  const { organizations, currentOrgId, currentOrg, setCurrentOrg, signOut, canManage, isSuperAdmin, role } = useOrganization();

  if (!currentOrgId) return null;

  return (
    <div className="flex items-center gap-2">
      {organizations.length > 1 && (
        <Select value={currentOrgId} onValueChange={setCurrentOrg}>
          <SelectTrigger aria-label="Empresa aberta" className="h-9 w-[120px] sm:w-[220px] text-xs">
            <Building2 className="h-3.5 w-3.5 mr-1 shrink-0" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {organizations.map(o => (
              <SelectItem key={o.id} value={o.id} className="text-xs">
                {o.name || "(sem nome)"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Menu da conta">
            {isSuperAdmin ? <Crown className="h-4 w-4 text-primary" /> : <Users className="h-4 w-4" />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="text-xs font-normal">
            <div className="font-medium">{currentOrg?.name}</div>
            {role && <div className="text-[10px] text-muted-foreground">{ROLE_LABELS[role]}</div>}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => navigate("/clientes")}>
            <Building2 className="h-4 w-4 mr-2" />Clientes
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate("/relatorios")}>
            <FileText className="h-4 w-4 mr-2" />Relatórios por cliente
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate("/select-org")}>
            <Building2 className="h-4 w-4 mr-2" />Trocar empresa
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate("/simulacoes")}>
            <FlaskConical className="h-4 w-4 mr-2" />Inventários de demonstração
          </DropdownMenuItem>
          {canManage && (
            <DropdownMenuItem onClick={() => navigate("/org/members")}>
              <Users className="h-4 w-4 mr-2" />Membros & convites
            </DropdownMenuItem>
          )}
          {isSuperAdmin && (
            <DropdownMenuItem onClick={() => navigate("/admin")}>
              <Crown className="h-4 w-4 mr-2" />Painel admin
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={async () => { await signOut(); navigate("/auth"); }}>
            <LogOut className="h-4 w-4 mr-2" />Sair
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
