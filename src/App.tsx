import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { OrganizationProvider, useOrganization } from "@/contexts/OrganizationContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import Index from "./pages/Index.tsx";
import Landing from "./pages/Landing";
import Onboarding from "./pages/Onboarding";
import PublicInventories from "./pages/PublicInventories";
import Clients from "./pages/Clients";
import ClientReports from "./pages/ClientReports";
import Terms from "./pages/Terms";
import Privacy from "./pages/Privacy";
import Auth from "./pages/Auth.tsx";
import ResetPassword from "./pages/ResetPassword.tsx";
import SelectOrg from "./pages/SelectOrg.tsx";
import OrganizationMembers from "./pages/OrganizationMembers.tsx";
import AcceptInvite from "./pages/AcceptInvite.tsx";
import SuperAdmin from "./pages/SuperAdmin.tsx";
import NotFound from "./pages/NotFound.tsx";

const queryClient = new QueryClient();

// Visitors see the presentation page; signed-in people go straight to their inventory.
function Home() {
  const { session, loading } = useOrganization();
  if (!loading && !session) return <Landing />;
  return <ProtectedRoute><Index /></ProtectedRoute>;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <OrganizationProvider>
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
        </OrganizationProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
