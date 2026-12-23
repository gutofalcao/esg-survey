import { supabase } from "@/integrations/supabase/client";
import type { ClientProfile } from "@/lib/clientProfiles";

/**
 * Cadastra a empresa e devolve o id. O id nasce aqui porque o vínculo de proprietário só é criado
 * depois da inserção: pedir a linha de volta na mesma chamada é recusado pela regra de leitura.
 */
export async function createOrganization(profile: ClientProfile, userId: string): Promise<string | null> {
  const id = crypto.randomUUID();
  const { error } = await supabase.from("organizations").insert({ ...profile, id, created_by: userId });
  if (error) { console.error("Error creating organization:", error); return null; }
  return id;
}
