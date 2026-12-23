import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import EmissionsSummary from "@/components/EmissionsSummary";
import EmissionsChart from "@/components/EmissionsChart";
import Scope2Comparison from "@/components/Scope2Comparison";
import InventoryTable from "@/components/InventoryTable";
import TargetForm from "@/components/TargetForm";
import ActionForm from "@/components/ActionForm";
import ReductionTargets from "@/components/ReductionTargets";
import ReductionAdvisor from "@/components/ReductionAdvisor";
import CompanyInfoForm from "@/components/CompanyInfoForm";
import IntensityDashboard from "@/components/IntensityDashboard";
import ProductionDataForm from "@/components/ProductionDataForm";
import EcoVadisSummary from "@/components/EcoVadisSummary";
import CertificateUpload from "@/components/CertificateUpload";
import StationaryCombustionForm from "@/components/forms/StationaryCombustionForm";
import MobileCombustionForm from "@/components/forms/MobileCombustionForm";
import FugitiveEmissionsForm from "@/components/forms/FugitiveEmissionsForm";
import ElectricityForm from "@/components/forms/ElectricityForm";
import GenericScopeForm from "@/components/forms/GenericScopeForm";
import PeriodMonitoringDashboard from "@/components/monitoring/PeriodMonitoringDashboard";
import MethodologyValidation from "@/components/MethodologyValidation";
import PeriodEntryForm from "@/components/monitoring/PeriodEntryForm";
import MonitoringFrequencyConfig from "@/components/monitoring/MonitoringFrequencyConfig";
import MonthlyTargetsManager from "@/components/monitoring/MonthlyTargetsManager";
import { useInventoryData } from "@/hooks/useInventoryData";
import { useProductionData } from "@/hooks/useProductionData";
import { usePeriodMonitoring } from "@/hooks/usePeriodMonitoring";
import { supabase } from "@/integrations/supabase/client";
import { Leaf, Factory, Cog, TreePine, Shovel, Zap, Truck, ShoppingCart, Package, Trash2, Plane, Users, Building, ArrowDown, ArrowUp, Recycle, BarChart3, DollarSign, FileDown, Award, CalendarClock, FileSpreadsheet, FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { exportInventoryPdf } from "@/utils/exportPdf";
import { PdfPreviewDialog } from "@/components/PdfPreviewDialog";
import OrgSwitcher from "@/components/OrgSwitcher";
import ImportSpreadsheetDialog from "@/components/ImportSpreadsheetDialog";
import { useOrganization } from "@/contexts/OrganizationContext";

const Index = () => {
  const navigate = useNavigate();
  const {
    sources, actions, targets, companyInfo, loading,
    addSource, updateSource, removeSource,
    addAction, updateAction, removeAction,
    addTarget, updateTarget, removeTarget,
    saveCompanyInfo,
  } = useInventoryData();

  const { production, upsertProduction, removeProduction } = useProductionData();

  const currentYear = new Date().getFullYear();
  const [monitoringYear, setMonitoringYear] = useState<number>(currentYear);
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const { canWrite } = useOrganization();
  const monitoring = usePeriodMonitoring(monitoringYear);

  const orgYears = companyInfo.inventoryYears && companyInfo.inventoryYears.length > 0
    ? [...companyInfo.inventoryYears].sort((a, b) => a - b)
    : undefined;

  const [overviewYear, setOverviewYear] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (orgYears && orgYears.length > 0 && (overviewYear === undefined || !orgYears.includes(overviewYear))) {
      setOverviewYear(orgYears[orgYears.length - 1]);
    }
  }, [orgYears, overviewYear]);

  const formProps = { sources, onAddSource: addSource, onRemoveSource: removeSource, years: orgYears };

  const { currentOrgId } = useOrganization();
  const [hasValidCertificate, setHasValidCertificate] = useState(false);
  const [certificates, setCertificates] = useState<Array<{file_name: string; certificate_type: string; issuing_body: string; issue_date: string | null; expiry_date: string | null}>>([]);
  useEffect(() => {
    if (!currentOrgId) { setCertificates([]); setHasValidCertificate(false); return; }
    const fetchCerts = async () => {
      const today = new Date().toISOString().split("T")[0];
      const { data } = await supabase
        .from("verification_certificates")
        .select("id, file_name, certificate_type, issuing_body, issue_date, expiry_date")
        .eq("organization_id", currentOrgId)
        .order("created_at", { ascending: false });
      if (data) {
        setCertificates(data);
        const hasValid = data.some(c => !c.expiry_date || c.expiry_date >= today);
        setHasValidCertificate(hasValid);
      }
    };
    fetchCerts();
  }, [currentOrgId]);
  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="h-10 w-10 rounded-lg bg-primary flex items-center justify-center mx-auto animate-pulse">
            <Leaf className="h-5 w-5 text-primary-foreground" />
          </div>
          <p className="text-muted-foreground text-sm">Carregando inventário…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Tabs defaultValue="overview" className="space-y-6">
        <header className="border-b bg-card sticky top-0 z-20 shadow-sm">
          <div className="container flex items-center justify-between py-3 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 rounded-lg bg-primary flex items-center justify-center shrink-0">
                <Leaf className="h-5 w-5 text-primary-foreground" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-display font-bold tracking-tight truncate">
                  {companyInfo.name || "Inventário GEE"}
                </h1>
                <p className="text-xs text-muted-foreground truncate">
                  Protocolo GHG · Corporate Standard · {companyInfo.consolidationApproach === "controle_operacional" ? "Controle Operacional" : companyInfo.consolidationApproach === "controle_financeiro" ? "Controle Financeiro" : "Participação Societária"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="outline" size="sm" title="Clientes" aria-label="Clientes" onClick={() => navigate("/clientes")}>
                <Building className="h-4 w-4" /><span className="hidden sm:inline sm:ml-2">Clientes</span>
              </Button>
              <Button variant="outline" size="sm" title="Inventários de demonstração" aria-label="Inventários de demonstração" onClick={() => navigate("/simulacoes")}>
                <FlaskConical className="h-4 w-4" />
                <span className="hidden sm:inline sm:ml-2">Demonstração</span>
              </Button>
              {canWrite && (
                <Button variant="outline" size="sm" className="gap-2" onClick={() => setImportOpen(true)}>
                  <FileSpreadsheet className="h-4 w-4" />
                  <span className="hidden sm:inline">Importar Excel</span>
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => setPdfPreviewOpen(true)}
              >
                <FileDown className="h-4 w-4" />
                <span className="hidden sm:inline">Exportar PDF</span>
              </Button>
              <OrgSwitcher />
            </div>
          </div>
          <div className="border-t bg-card">
            <div className="container py-1.5">
              <TabsList className="h-auto w-full gap-0.5 p-1 bg-muted/60 flex-nowrap flex justify-between">
                <TabsTrigger value="overview" className="flex-1 min-w-0 text-[clamp(0.625rem,1.4vw,0.75rem)] px-1 py-1 whitespace-nowrap">Visão Geral</TabsTrigger>
                <TabsTrigger value="scope1" className="flex-1 min-w-0 text-[clamp(0.625rem,1.4vw,0.75rem)] px-1 py-1 whitespace-nowrap">Escopo 1</TabsTrigger>
                <TabsTrigger value="scope2" className="flex-1 min-w-0 text-[clamp(0.625rem,1.4vw,0.75rem)] px-1 py-1 whitespace-nowrap">Escopo 2</TabsTrigger>
                <TabsTrigger value="scope3" className="flex-1 min-w-0 text-[clamp(0.625rem,1.4vw,0.75rem)] px-1 py-1 whitespace-nowrap">Escopo 3</TabsTrigger>
                <TabsTrigger value="inventory" className="flex-1 min-w-0 text-[clamp(0.625rem,1.4vw,0.75rem)] px-1 py-1 whitespace-nowrap">Inventário</TabsTrigger>
                <TabsTrigger value="monitoring" className="flex-1 min-w-0 text-[clamp(0.625rem,1.4vw,0.75rem)] px-1 py-1 whitespace-nowrap">Monitoramento</TabsTrigger>
                <TabsTrigger value="performance" className="flex-1 min-w-0 text-[clamp(0.625rem,1.4vw,0.75rem)] px-1 py-1 whitespace-nowrap">Desempenho</TabsTrigger>
                <TabsTrigger value="ecovadis" className="flex-1 min-w-0 text-[clamp(0.625rem,1.4vw,0.75rem)] px-1 py-1 whitespace-nowrap">EcoVadis</TabsTrigger>
                <TabsTrigger value="targets" className="flex-1 min-w-0 text-[clamp(0.625rem,1.4vw,0.75rem)] px-1 py-1 whitespace-nowrap">Metas & Ações</TabsTrigger>
                <TabsTrigger value="validation" className="flex-1 min-w-0 text-[clamp(0.625rem,1.4vw,0.75rem)] px-1 py-1 whitespace-nowrap">Validação</TabsTrigger>
                <TabsTrigger value="company" className="flex-1 min-w-0 text-[clamp(0.625rem,1.4vw,0.75rem)] px-1 py-1 whitespace-nowrap">Organização</TabsTrigger>
              </TabsList>
            </div>
          </div>
        </header>

        <main className="container py-6 space-y-8">
          <EmissionsSummary sources={sources} years={orgYears} selectedYear={overviewYear} onYearChange={setOverviewYear} />

          <TabsContent value="overview" className="space-y-6">
            <EmissionsChart sources={sources} years={orgYears} selectedYear={overviewYear} />
            {overviewYear !== undefined && <Scope2Comparison sources={sources} year={overviewYear} production={production} />}
            <IntensityDashboard sources={sources} production={production} years={orgYears} />
          </TabsContent>

          <TabsContent value="scope1" className="space-y-6">
            <div className="flex items-center gap-2 mb-2">
              <div className="h-3 w-3 rounded-full bg-scope1" />
              <h2 className="text-lg font-display font-bold">Escopo 1 — Emissões Diretas</h2>
            </div>
            <StationaryCombustionForm {...formProps} />
            <MobileCombustionForm {...formProps} />
            <FugitiveEmissionsForm {...formProps} />
            <GenericScopeForm {...formProps} scope={1} categoryId="processos_industriais" title="Processos Industriais" description="Emissões de processos físicos ou químicos de produção (não combustão)" icon={Cog} iconColor="text-scope1" />
            <GenericScopeForm {...formProps} scope={1} categoryId="agropecuaria" title="Agropecuária" description="Fermentação entérica, manejo de dejetos, cultivo de arroz, solos agrícolas" icon={TreePine} iconColor="text-scope1" />
            <GenericScopeForm {...formProps} scope={1} categoryId="mudanca_uso_solo" title="Mudança de Uso do Solo" description="Alterações no estoque de carbono do solo e biomassa" icon={Shovel} iconColor="text-scope1" />
          </TabsContent>

          <TabsContent value="scope2" className="space-y-6">
            <div className="flex items-center gap-2 mb-2">
              <div className="h-3 w-3 rounded-full bg-scope2" />
              <h2 className="text-lg font-display font-bold">Escopo 2 — Energia Elétrica</h2>
            </div>
            {overviewYear !== undefined && <Scope2Comparison sources={sources} year={overviewYear} production={production} />}
            <ElectricityForm {...formProps} />
          </TabsContent>

          <TabsContent value="scope3" className="space-y-6">
            <div className="flex items-center gap-2 mb-2">
              <div className="h-3 w-3 rounded-full bg-scope3" />
              <h2 className="text-lg font-display font-bold">Escopo 3 — Outras Emissões Indiretas</h2>
            </div>
            <GenericScopeForm {...formProps} scope={3} categoryId="3.1" title="Cat. 1 – Bens e Serviços Comprados" description="Emissões do ciclo de vida de bens e serviços adquiridos" icon={ShoppingCart} />
            <GenericScopeForm {...formProps} scope={3} categoryId="3.2" title="Cat. 2 – Bens de Capital" description="Fabricação de bens de capital adquiridos" icon={Factory} />
            <GenericScopeForm {...formProps} scope={3} categoryId="3.3" title="Cat. 3 – Combustível e Energia (fora E1/E2)" description="Extração, produção e transporte de combustíveis" icon={Zap} />
            <GenericScopeForm {...formProps} scope={3} categoryId="3.4" title="Cat. 4 – Transporte e Distribuição (upstream)" description="Frete de produtos comprados em veículos de terceiros" icon={Truck} showTransportHelper />
            <GenericScopeForm {...formProps} scope={3} categoryId="3.5" title="Cat. 5 – Resíduos das Operações" description="Tratamento e disposição final de resíduos e efluentes" icon={Trash2} showWasteHelper />
            <GenericScopeForm {...formProps} scope={3} categoryId="3.6" title="Cat. 6 – Viagens a Negócios" description="Transporte aéreo, rodoviário e outros em deslocamentos de trabalho" icon={Plane} showTransportHelper />
            <GenericScopeForm {...formProps} scope={3} categoryId="3.7" title="Cat. 7 – Deslocamento Casa-Trabalho" description="Commuting diário dos funcionários" icon={Users} showTransportHelper />
            <GenericScopeForm {...formProps} scope={3} categoryId="3.8" title="Cat. 8 – Bens Arrendados (arrendatária)" description="Operação de bens arrendados pela organização" icon={Building} />
            <GenericScopeForm {...formProps} scope={3} categoryId="3.9" title="Cat. 9 – Transporte e Distribuição (downstream)" description="Transporte de produtos vendidos não pago pela organização" icon={ArrowDown} showTransportHelper />
            <GenericScopeForm {...formProps} scope={3} categoryId="3.10" title="Cat. 10 – Processamento de Produtos Vendidos" description="Processamento de produtos intermediários vendidos" icon={Cog} />
            <GenericScopeForm {...formProps} scope={3} categoryId="3.11" title="Cat. 11 – Uso de Bens e Serviços Vendidos" description="Emissões do uso final de bens vendidos" icon={Package} />
            <GenericScopeForm {...formProps} scope={3} categoryId="3.12" title="Cat. 12 – Tratamento de Fim de Vida" description="Disposição final de produtos vendidos" icon={Recycle} />
            <GenericScopeForm {...formProps} scope={3} categoryId="3.13" title="Cat. 13 – Bens Arrendados (arrendadora)" description="Bens de propriedade arrendados a terceiros" icon={ArrowUp} />
            <GenericScopeForm {...formProps} scope={3} categoryId="3.14" title="Cat. 14 – Franquias" description="Operações de franquias" icon={BarChart3} />
            <GenericScopeForm {...formProps} scope={3} categoryId="3.15" title="Cat. 15 – Investimentos" description="Emissões das operações de investimentos" icon={DollarSign} />
          </TabsContent>

          <TabsContent value="inventory">
            <InventoryTable sources={sources} onUpdateSource={updateSource} onRemoveSource={removeSource} years={orgYears} />
          </TabsContent>

          <TabsContent value="monitoring" className="space-y-6">
            <div className="flex items-center gap-2 mb-2">
              <CalendarClock className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-display font-bold">Monitoramento Periódico</h2>
            </div>
            <PeriodMonitoringDashboard
              year={monitoringYear}
              years={orgYears && orgYears.length > 0
                ? orgYears
                : [currentYear - 1, currentYear, currentYear + 1]}
              onYearChange={setMonitoringYear}
              sources={sources}
              entries={monitoring.entries}
              targets={monitoring.targets}
            />
            <PeriodEntryForm
              year={monitoringYear}
              sources={sources}
              entries={monitoring.entries}
              targets={monitoring.targets}
              onUpsert={monitoring.upsertEntry}
              onSetStatus={monitoring.setEntryStatus}
              onDelete={monitoring.deleteEntry}
            />
            <MonthlyTargetsManager
              year={monitoringYear}
              targets={monitoring.targets}
              entries={monitoring.entries}
              onUpsertTarget={monitoring.upsertMonthlyTarget}
              sourcesScopeMap={new Map(sources.map(s => [s.id, s.scope]))}
            />
            <MonitoringFrequencyConfig sources={sources} onChanged={() => window.location.reload()} />
          </TabsContent>

          <TabsContent value="performance" className="space-y-6">
            <ProductionDataForm
              production={production}
              onUpsert={upsertProduction}
              onRemove={removeProduction}
              years={orgYears}
            />
            <IntensityDashboard sources={sources} production={production} years={orgYears} />
          </TabsContent>

          <TabsContent value="ecovadis" className="space-y-6">
            <EcoVadisSummary
              sources={sources}
              actions={actions}
              targets={targets}
              inventoryYears={companyInfo.inventoryYears}
              baseYear={companyInfo.baseYear}
              production={production}
              hasValidCertificate={hasValidCertificate}
            />
            <CertificateUpload />
          </TabsContent>

          <TabsContent value="targets" className="space-y-6">
            {canWrite && currentOrgId && <ReductionAdvisor key={currentOrgId} organizationId={currentOrgId} years={orgYears ?? []} />}
            <ReductionTargets targets={targets} sources={sources} />
            <TargetForm
              targets={targets}
              onAdd={addTarget}
              onUpdate={updateTarget}
              onRemove={removeTarget}
            />
            <ActionForm
              actions={actions}
              onAdd={addAction}
              onUpdate={updateAction}
              onRemove={removeAction}
            />
          </TabsContent>

          <TabsContent value="validation">
            <MethodologyValidation sources={sources} companyInfo={companyInfo} />
          </TabsContent>

          <TabsContent value="company">
            <CompanyInfoForm companyInfo={companyInfo} onSave={saveCompanyInfo} />
          </TabsContent>
        </main>
      </Tabs>
      <ImportSpreadsheetDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        sources={sources}
        years={orgYears ?? []}
        onAddSource={addSource}
        onUpdateSource={updateSource}
      />
      <PdfPreviewDialog
        open={pdfPreviewOpen}
        onOpenChange={setPdfPreviewOpen}
        data={{ sources, actions, targets, companyInfo, production, certificates }}
      />
    </div>
  );
};

export default Index;
