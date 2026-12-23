import { createContext, useContext, useEffect, useState, useCallback, useRef, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session } from "@supabase/supabase-js";
import { queryClient } from "@/lib/queryClient";

export type OrgRole = "owner" | "admin" | "editor" | "viewer";

export interface Organization {
  id: string;
  name: string;
  cnpj: string;
  sector: string;
  consolidation_approach: string;
  base_year: number;
  inventory_years: number[];
  responsible_person: string;
  responsible_email: string;
  logo_path?: string | null;
  created_by: string | null;
  deleted_at?: string | null;
  role?: OrgRole; // user's role in this org (computed)
}

interface OrganizationContextValue {
  session: Session | null;
  loading: boolean;
  /** As empresas não puderam ser lidas; é diferente de não ter empresa. */
  loadError: boolean;
  isSuperAdmin: boolean;
  organizations: Organization[];
  currentOrg: Organization | null;
  currentOrgId: string | null;
  role: OrgRole | null;
  canWrite: boolean;
  canManage: boolean;
  setCurrentOrg: (orgId: string) => void;
  refreshOrgs: () => Promise<void>;
  signOut: () => Promise<void>;
}

const OrganizationContext = createContext<OrganizationContextValue | null>(null);

const STORAGE_KEY = "ghg.currentOrgId";

export function OrganizationProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  // User whose companies are loaded; until it matches the session, routes keep showing the loading state.
  const [orgsUserId, setOrgsUserId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const request = useRef(0);
  const loadedUser = useRef<string | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [currentOrgId, setCurrentOrgIdState] = useState<string | null>(
    () => localStorage.getItem(STORAGE_KEY)
  );

  const setCurrentOrg = useCallback((orgId: string) => {
    setCurrentOrgIdState(orgId);
    localStorage.setItem(STORAGE_KEY, orgId);
  }, []);

  const loadOrgs = useCallback(async (userId: string) => {
    const current = ++request.current;
    // Load orgs the user can see (RLS filters automatically)
    const [roles, orgs, memberships] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase.from("organizations").select("*").order("name", { ascending: true }),
      supabase.from("organization_members").select("organization_id, role").eq("user_id", userId),
    ]);
    // Resposta de uma sessão ou de um pedido anterior não substitui a mais recente.
    if (current !== request.current) return;

    if (roles.error || orgs.error || memberships.error) {
      console.error("Error loading organizations:", roles.error ?? orgs.error ?? memberships.error);
      // Uma atualização que falha mantém na tela o que já estava carregado.
      setLoadError(loadedUser.current !== userId);
      setOrgsUserId(userId);
      return;
    }
    setLoadError(false);
    loadedUser.current = userId;
    const isAdmin = roles.data.some(r => r.role === "super_admin");
    setIsSuperAdmin(isAdmin);

    const roleMap = new Map<string, OrgRole>(memberships.data.map(m => [m.organization_id, m.role as OrgRole]));

    const enriched: Organization[] = orgs.data.filter(o => !o.deleted_at).map(o => ({
      ...o,
      inventory_years: (o.inventory_years as number[]) || [],
      role: isAdmin ? "owner" : roleMap.get(o.id),
    }));

    setOrganizations(enriched);

    // Pick a current org if needed
    if (enriched.length > 0) {
      const stored = localStorage.getItem(STORAGE_KEY);
      const valid = stored && enriched.find(o => o.id === stored);
      if (!valid) {
        setCurrentOrg(enriched[0].id);
      }
    } else {
      setCurrentOrgIdState(null);
      localStorage.removeItem(STORAGE_KEY);
    }
    setOrgsUserId(userId);
  }, [setCurrentOrg]);

  const refreshOrgs = useCallback(async () => {
    if (session?.user) await loadOrgs(session.user.id);
  }, [session, loadOrgs]);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (!newSession) {
        // Nada da conta anterior pode sobrar para quem entrar depois no mesmo navegador.
        request.current++;
        loadedUser.current = null;
        queryClient.clear();
        setOrgsUserId(null);
        setLoadError(false);
        setOrganizations([]);
        setCurrentOrgIdState(null);
        setIsSuperAdmin(false);
        localStorage.removeItem(STORAGE_KEY);
      }
    });

    // Companies are loaded once, by the effect below, when the signed-in user is known.
    supabase.auth.getSession().then(({ data: { session: existing } }) => setSession(existing))
      .catch(error => console.error("Error reading session:", error))
      .finally(() => setLoading(false));

    return () => subscription.unsubscribe();
  }, []);

  // Refresh orgs when session changes (after login)
  const userId = session?.user.id;
  useEffect(() => {
    if (userId) loadOrgs(userId);
  }, [userId, loadOrgs]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const currentOrg = organizations.find(o => o.id === currentOrgId) || null;
  const role = currentOrg?.role || null;
  const canWrite = isSuperAdmin || (role !== null && ["owner", "admin", "editor"].includes(role));
  const canManage = isSuperAdmin || (role !== null && ["owner", "admin"].includes(role));

  return (
    <OrganizationContext.Provider
      value={{
        session,
        loading: loading || (!!session?.user && orgsUserId !== session.user.id),
        loadError,
        isSuperAdmin,
        organizations,
        currentOrg,
        currentOrgId,
        role,
        canWrite,
        canManage,
        setCurrentOrg,
        refreshOrgs,
        signOut,
      }}
    >
      {children}
    </OrganizationContext.Provider>
  );
}

export function useOrganization() {
  const ctx = useContext(OrganizationContext);
  if (!ctx) throw new Error("useOrganization must be used inside OrganizationProvider");
  return ctx;
}
