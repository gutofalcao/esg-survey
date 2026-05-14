// Edge function: manage super_admin role by email
// Only callable by an existing super_admin
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface Payload {
  action: "list" | "promote" | "demote";
  email?: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const ANON = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(SUPABASE_URL, ANON, {
      global: { headers: { Authorization: authHeader } },
    });
    const admin = createClient(SUPABASE_URL, SERVICE);

    const { data: { user }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: "Não autenticado" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify caller is super_admin
    const { data: isAdmin } = await admin.rpc("is_super_admin", { _user_id: user.id });
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Acesso negado" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = (await req.json()) as Payload;

    if (body.action === "list") {
      // Return all super_admins enriched with email
      const { data: roles } = await admin.from("user_roles").select("id, user_id, created_at").eq("role", "super_admin");
      const result: Array<{ id: string; user_id: string; email: string; created_at: string }> = [];
      for (const r of roles ?? []) {
        const { data: u } = await admin.auth.admin.getUserById(r.user_id);
        result.push({ id: r.id, user_id: r.user_id, email: u.user?.email ?? "(desconhecido)", created_at: r.created_at });
      }
      return new Response(JSON.stringify({ admins: result }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const email = (body.email ?? "").trim().toLowerCase();
    if (!email) {
      return new Response(JSON.stringify({ error: "E-mail obrigatório" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Resolve email -> user via paginated listUsers (service role)
    let targetId: string | null = null;
    let page = 1;
    while (page <= 20 && !targetId) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) break;
      const found = data.users.find(u => (u.email ?? "").toLowerCase() === email);
      if (found) targetId = found.id;
      if (!data.users.length || data.users.length < 200) break;
      page++;
    }

    if (!targetId) {
      return new Response(JSON.stringify({ error: "Usuário não encontrado. Ele precisa ter feito login pelo menos uma vez." }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (body.action === "promote") {
      const { error } = await admin.from("user_roles").insert({ user_id: targetId, role: "super_admin" });
      if (error && !error.message.includes("duplicate")) {
        console.error("promote_super_admin insert error:", error);
        return new Response(JSON.stringify({ error: "Não foi possível promover o usuário." }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      await admin.from("audit_logs").insert({
        action: "promote_super_admin",
        target_type: "user",
        target_id: targetId,
        target_label: email,
        actor_id: user.id,
        actor_email: user.email ?? null,
        details: {},
      });
      return new Response(JSON.stringify({ success: true, user_id: targetId }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (body.action === "demote") {
      if (targetId === user.id) {
        return new Response(JSON.stringify({ error: "Você não pode rebaixar a si mesmo" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { error } = await admin.from("user_roles").delete().eq("user_id", targetId).eq("role", "super_admin");
      if (error) {
        console.error("demote_super_admin delete error:", error);
        return new Response(JSON.stringify({ error: "Não foi possível rebaixar o usuário." }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      await admin.from("audit_logs").insert({
        action: "demote_super_admin",
        target_type: "user",
        target_id: targetId,
        target_label: email,
        actor_id: user.id,
        actor_email: user.email ?? null,
        details: {},
      });
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Ação inválida" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("manage-super-admin unexpected error:", e);
    return new Response(JSON.stringify({ error: "Ocorreu um erro interno." }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
