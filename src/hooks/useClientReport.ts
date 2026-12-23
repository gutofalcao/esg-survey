import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAll } from "@/lib/fetchAll";
import type { ClientReportRows } from "@/lib/clientReports";

export function useClientReport(organizationId: string | undefined) {
  return useQuery({
    queryKey: ["client-report", organizationId],
    enabled: Boolean(organizationId),
    queryFn: async (): Promise<ClientReportRows> => {
      if (!organizationId) throw new Error("Selecione um cliente.");
      const [sources, actions, targets, production, certificates] = await Promise.all([
        fetchAll((from, to) => supabase.from("emission_sources").select("*").eq("organization_id", organizationId).is("deleted_at", null).order("created_at").order("id").range(from, to)),
        supabase.from("reduction_actions").select("*").eq("organization_id", organizationId).is("deleted_at", null),
        supabase.from("reduction_targets").select("*").eq("organization_id", organizationId).is("deleted_at", null),
        supabase.from("production_data").select("*").eq("organization_id", organizationId).is("deleted_at", null).order("year"),
        supabase.from("verification_certificates").select("*").eq("organization_id", organizationId).is("deleted_at", null).order("created_at", { ascending: false }),
      ]);
      for (const response of [actions, targets, production, certificates]) {
        if (response.error) throw new Error("Não foi possível carregar o inventário deste cliente.");
      }
      return { sources, actions: actions.data ?? [], targets: targets.data ?? [],
        production: production.data ?? [], certificates: certificates.data ?? [] };
    },
  });
}