import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

const ACTION_LABELS: Record<string, string> = {
  create: "Criação",
  update: "Alteração",
  cancel: "Cancelamento",
  restore: "Reativação",
  revoke: "Revogação",
  delete: "Exclusão",
};

const TABLE_LABELS: Record<string, string> = {
  emission_sources: "Fonte de emissão",
  reduction_actions: "Ação de redução",
  reduction_targets: "Meta",
  production_data: "Produção",
  period_entries: "Lançamento periódico",
  monthly_targets: "Meta mensal",
  verification_certificates: "Certificado",
  organization_members: "Membro",
  organization_invitations: "Convite",
  organizations: "Dados da empresa",
};

const HIDDEN_FIELDS = new Set(["updated_at", "deleted_by", "organization_id", "id"]);

function changedFields(details: unknown): string {
  const alt = (details as { alteracoes?: Record<string, unknown> } | null)?.alteracoes;
  if (!alt) return "";
  return Object.keys(alt).filter(k => !HIDDEN_FIELDS.has(k)).join(", ");
}

function fmtDateTime(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString("pt-BR")} ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}

export default function OrgAuditTrail({ organizationId }: { organizationId: string }) {
  const { data = [], isLoading } = useQuery({
    queryKey: ["org-audit", organizationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("id, action, target_type, target_label, actor_email, details, created_at")
        .eq("organization_id", organizationId)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Trilha de auditoria</CardTitle>
        <CardDescription>
          Registro imutável de criações, alterações e cancelamentos (últimos 200 eventos).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data/hora</TableHead>
              <TableHead>Usuário</TableHead>
              <TableHead>Evento</TableHead>
              <TableHead>Registro</TableHead>
              <TableHead>Campos alterados</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map(log => (
              <TableRow key={log.id}>
                <TableCell className="text-xs whitespace-nowrap">{fmtDateTime(log.created_at)}</TableCell>
                <TableCell className="text-xs">{log.actor_email || "sistema"}</TableCell>
                <TableCell>
                  <Badge variant={log.action === "cancel" || log.action === "delete" ? "destructive" : "outline"}>
                    {ACTION_LABELS[log.action] ?? log.action}
                  </Badge>
                </TableCell>
                <TableCell className="text-xs">
                  <span className="text-muted-foreground">{TABLE_LABELS[log.target_type] ?? log.target_type}:</span>{" "}
                  {log.target_label}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">{changedFields(log.details)}</TableCell>
              </TableRow>
            ))}
            {!isLoading && data.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground text-sm py-6">
                  Nenhum evento registrado ainda.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
