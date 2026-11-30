import { supabase } from "@/integrations/supabase/client";

/** Campos de cancelamento lógico: nenhum registro de negócio é apagado fisicamente. */
export async function cancelStamp() {
  const { data } = await supabase.auth.getUser();
  return { deleted_at: new Date().toISOString(), deleted_by: data.user?.id ?? null };
}

/** Usado em upserts para reativar um registro previamente cancelado. */
export const ACTIVE_STAMP = { deleted_at: null, deleted_by: null } as const;
