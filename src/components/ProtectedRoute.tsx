import { Navigate, useLocation } from "react-router-dom";
import { useOrganization } from "@/contexts/OrganizationContext";
import LoadError from "@/components/LoadError";
import { Button } from "@/components/ui/button";
import { requiredEntryPath } from "@/lib/entryRoute";

export default function ProtectedRoute({
  children,
  requireOrg = true,
  requireSuperAdmin = false,
}: {
  children: React.ReactNode;
  requireOrg?: boolean;
  requireSuperAdmin?: boolean;
}) {
  const { session, loading, organizations, currentOrgId, isSuperAdmin, loadError, refreshOrgs, signOut } = useOrganization();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        Carregando...
      </div>
    );
  }

  if (!session) {
    return <Navigate to={location.pathname === "/" ? "/auth" : `/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }

  if (loadError) {
    return <LoadError title="Não foi possível carregar suas empresas" description="Seus dados continuam salvos. Verifique a conexão e tente novamente." onRetry={refreshOrgs}>
      <Button variant="outline" onClick={signOut}>Sair</Button>
    </LoadError>;
  }

  if (requireSuperAdmin && !isSuperAdmin) {
    return <Navigate to="/" replace />;
  }

  if (requireOrg) {
    // No company yet → first-company setup; companies but none open → selector
    const entry = requiredEntryPath({ organizationCount: organizations.length, isSuperAdmin, hasCurrentOrg: !!currentOrgId });
    if (entry) return <Navigate to={entry} replace />;
  }

  return <>{children}</>;
}
