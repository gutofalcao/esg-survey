import { lazy, Suspense } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { OrganizationProvider, useOrganization } from "@/contexts/OrganizationContext";
import ErrorBoundary from "@/components/ErrorBoundary";
import ProtectedRoute from "@/components/ProtectedRoute";
import { queryClient } from "@/lib/queryClient";
import Landing from "./pages/Landing";

// Cada tela é baixada só quando aberta: o visitante não carrega gráficos, PDF e formulários do inventário.
const Index = lazy(() => import("./pages/Index"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
const PublicInventories = lazy(() => import("./pages/PublicInventories"));
const Clients = lazy(() => import("./pages/Clients"));
const ClientReports = lazy(() => import("./pages/ClientReports"));
const Terms = lazy(() => import("./pages/Terms"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Auth = lazy(() => import("./pages/Auth"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const SelectOrg = lazy(() => import("./pages/SelectOrg"));
const OrganizationMembers = lazy(() => import("./pages/OrganizationMembers"));
const AcceptInvite = lazy(() => import("./pages/AcceptInvite"));
const SuperAdmin = lazy(() => import("./pages/SuperAdmin"));
const NotFound = lazy(() => import("./pages/NotFound"));

// Visitors see the presentation page; signed-in people go straight to their inventory.
function Home() {
  const { session, loading } = useOrganization();
  if (!loading && !session) return <Landing />;
  return <ProtectedRoute><Index /></ProtectedRoute>;
}

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <BrowserRouter>
          <OrganizationProvider>
            <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-muted-foreground">Carregando…</div>}>
              <Routes>
                <Route path="/auth" element={<Auth />} />
                <Route path="/termos" element={<Terms />} />
                <Route path="/privacidade" element={<Privacy />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/invite/:token" element={<AcceptInvite />} />
                <Route path="/select-org" element={<ProtectedRoute requireOrg={false}><SelectOrg /></ProtectedRoute>} />
                <Route path="/clientes" element={<ProtectedRoute requireOrg={false}><Clients /></ProtectedRoute>} />
                <Route path="/relatorios" element={<ProtectedRoute requireOrg={false}><ClientReports /></ProtectedRoute>} />
                <Route path="/simulacoes" element={<ProtectedRoute requireOrg={false}><PublicInventories /></ProtectedRoute>} />
                <Route path="/admin" element={<ProtectedRoute requireOrg={false} requireSuperAdmin><SuperAdmin /></ProtectedRoute>} />
                <Route path="/org/members" element={<ProtectedRoute><OrganizationMembers /></ProtectedRoute>} />
                <Route path="/primeiros-passos" element={<ProtectedRoute requireOrg={false}><Onboarding /></ProtectedRoute>} />
                <Route path="/" element={<Home />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </OrganizationProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
