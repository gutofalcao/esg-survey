import { Navigate, useLocation } from "react-router-dom";
import { useOrganization } from "@/contexts/OrganizationContext";

export default function ProtectedRoute({
  children,
  requireOrg = true,
  requireSuperAdmin = false,
}: {
  children: React.ReactNode;
  requireOrg?: boolean;
  requireSuperAdmin?: boolean;
}) {
  const { session, loading, organizations, currentOrgId, isSuperAdmin } = useOrganization();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        Carregando...
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/auth" state={{ from: location.pathname }} replace />;
  }

  if (requireSuperAdmin && !isSuperAdmin) {
    return <Navigate to="/" replace />;
  }

  if (requireOrg && !currentOrgId) {
    // No org yet → send to selector
    return <Navigate to="/select-org" replace />;
  }

  return <>{children}</>;
}
