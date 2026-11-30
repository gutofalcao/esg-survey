import { z } from "zod";
import type { Organization } from "@/contexts/OrganizationContext";

export const clientProfileSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome do cliente."),
  cnpj: z.string().trim(),
  sector: z.string().trim(),
  responsible_person: z.string().trim(),
  responsible_email: z.union([z.literal(""), z.string().trim().email("Informe um e-mail válido.")]),
  consolidation_approach: z.enum(["controle_operacional", "controle_financeiro", "participacao_societaria"]),
  base_year: z.number().int(),
  inventory_years: z.array(z.number().int()).min(1, "Selecione pelo menos um ano de inventário."),
}).refine(profile => profile.inventory_years.includes(profile.base_year), {
  path: ["base_year"], message: "O ano base deve pertencer aos anos do inventário.",
});
export type ClientProfile = z.infer<typeof clientProfileSchema>;

// UI affordance only; the database remains authoritative for every mutation.
export function canManageClient(org: Pick<Organization, "role">, isSuperAdmin: boolean) {
  return isSuperAdmin || org.role === "owner" || org.role === "admin";
}