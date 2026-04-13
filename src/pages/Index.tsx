import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  defaultEmissionSources, defaultReductionActions, defaultTargets,
  defaultCompanyInfo, type EmissionSource, type CompanyInfo
} from "@/data/ghgData";
import EmissionsSummary from "@/components/EmissionsSummary";
import EmissionsChart from "@/components/EmissionsChart";
import InventoryTable from "@/components/InventoryTable";
import TargetForm from "@/components/TargetForm";
import ActionForm from "@/components/ActionForm";
import ReductionTargets from "@/components/ReductionTargets";
import CompanyInfoForm from "@/components/CompanyInfoForm";
import StationaryCombustionForm from "@/components/forms/StationaryCombustionForm";
import MobileCombustionForm from "@/components/forms/MobileCombustionForm";
import FugitiveEmissionsForm from "@/components/forms/FugitiveEmissionsForm";
import ElectricityForm from "@/components/forms/ElectricityForm";
import GenericScopeForm from "@/components/forms/GenericScopeForm";
import { Leaf, Factory, Cog, TreePine, Shovel, Zap, Truck, ShoppingCart, Package, Trash2, Plane, Users, Building, ArrowDown, ArrowUp, Recycle, BarChart3, DollarSign } from "lucide-react";

const Index = () => {
  const [sources, setSources] = useState<EmissionSource[]>(defaultEmissionSources);
  const [actions, setActions] = useState(defaultReductionActions);
  const [targets, setTargets] = useState(defaultTargets);
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo>(defaultCompanyInfo);

  const handleAddSource = (source: EmissionSource) => {
    setSources(prev => [...prev, source]);
  };

  const handleRemoveSource = (id: string) => {
    setSources(prev => prev.filter(s => s.id !== id));
  };

  const formProps = { sources, onAddSource: handleAddSource, onRemoveSource: handleRemoveSource };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="container flex items-center gap-3 py-4">
          <div className="h-10 w-10 rounded-lg bg-primary flex items-center justify-center">
            <Leaf className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-display font-bold tracking-tight">
              {companyInfo.name || "Inventário GEE"}
            </h1>
            <p className="text-xs text-muted-foreground">
              Protocolo GHG · Corporate Standard · {companyInfo.consolidationApproach === "controle_operacional" ? "Controle Operacional" : companyInfo.consolidationApproach === "controle_financeiro" ? "Controle Financeiro" : "Participação Societária"}
            </p>
          </div>
        </div>
      </header>

      <main className="container py-8 space-y-8">
        <EmissionsSummary sources={sources} />

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="flex-wrap h-auto gap-1">
            <TabsTrigger value="overview">Visão Geral</TabsTrigger>
            <TabsTrigger value="scope1">Escopo 1</TabsTrigger>
            <TabsTrigger value="scope2">Escopo 2</TabsTrigger>
            <TabsTrigger value="scope3">Escopo 3</TabsTrigger>
            <TabsTrigger value="inventory">Inventário</TabsTrigger>
            <TabsTrigger value="targets">Metas & Ações</TabsTrigger>
            <TabsTrigger value="company">Organização</TabsTrigger>
          </TabsList>

          {/* ===== VISÃO GERAL ===== */}
          <TabsContent value="overview" className="space-y-6">
            <EmissionsChart sources={sources} />
          </TabsContent>

          {/* ===== ESCOPO 1 — Emissões Diretas ===== */}
          <TabsContent value="scope1" className="space-y-6">
            <div className="flex items-center gap-2 mb-2">
              <div className="h-3 w-3 rounded-full bg-scope1" />
              <h2 className="text-lg font-display font-bold">Escopo 1 — Emissões Diretas</h2>
            </div>

            <StationaryCombustionForm {...formProps} />
            <MobileCombustionForm {...formProps} />
            <FugitiveEmissionsForm {...formProps} />

            <GenericScopeForm
              {...formProps} scope={1} categoryId="processos_industriais"
              title="Processos Industriais" description="Emissões de processos físicos ou químicos de produção (não combustão)"
              icon={Cog} iconColor="text-scope1"
            />
            <GenericScopeForm
              {...formProps} scope={1} categoryId="agropecuaria"
              title="Agropecuária" description="Fermentação entérica, manejo de dejetos, cultivo de arroz, solos agrícolas"
              icon={TreePine} iconColor="text-scope1"
            />
            <GenericScopeForm
              {...formProps} scope={1} categoryId="mudanca_uso_solo"
              title="Mudança de Uso do Solo" description="Alterações no estoque de carbono do solo e biomassa"
              icon={Shovel} iconColor="text-scope1"
            />
          </TabsContent>

          {/* ===== ESCOPO 2 — Energia ===== */}
          <TabsContent value="scope2" className="space-y-6">
            <div className="flex items-center gap-2 mb-2">
              <div className="h-3 w-3 rounded-full bg-scope2" />
              <h2 className="text-lg font-display font-bold">Escopo 2 — Energia Elétrica</h2>
            </div>
            <ElectricityForm {...formProps} />
          </TabsContent>

          {/* ===== ESCOPO 3 — Outras Indiretas ===== */}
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

          {/* ===== INVENTÁRIO ===== */}
          <TabsContent value="inventory">
            <InventoryTable sources={sources} />
          </TabsContent>

          {/* ===== METAS & AÇÕES ===== */}
          <TabsContent value="targets" className="space-y-6">
            <ReductionTargets targets={targets} sources={sources} />
            <TargetForm
              targets={targets}
              onAdd={t => setTargets(prev => [...prev, t])}
              onUpdate={t => setTargets(prev => prev.map(x => x.id === t.id ? t : x))}
              onRemove={id => setTargets(prev => prev.filter(x => x.id !== id))}
            />
            <ActionForm
              actions={actions}
              onAdd={a => setActions(prev => [...prev, a])}
              onUpdate={a => setActions(prev => prev.map(x => x.id === a.id ? a : x))}
              onRemove={id => setActions(prev => prev.filter(x => x.id !== id))}
            />
          </TabsContent>

          {/* ===== ORGANIZAÇÃO ===== */}
          <TabsContent value="company">
            <CompanyInfoForm companyInfo={companyInfo} onSave={setCompanyInfo} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default Index;
