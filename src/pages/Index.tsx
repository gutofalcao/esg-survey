import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { defaultEmissionSources, defaultReductionActions, defaultTargets } from "@/data/ghgData";
import EmissionsSummary from "@/components/EmissionsSummary";
import EmissionsChart from "@/components/EmissionsChart";
import InventoryTable from "@/components/InventoryTable";
import ReductionActions from "@/components/ReductionActions";
import ReductionTargets from "@/components/ReductionTargets";
import { Leaf } from "lucide-react";

const Index = () => {
  const [sources] = useState(defaultEmissionSources);
  const [actions] = useState(defaultReductionActions);
  const [targets] = useState(defaultTargets);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="container flex items-center gap-3 py-4">
          <div className="h-10 w-10 rounded-lg bg-primary flex items-center justify-center">
            <Leaf className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-display font-bold tracking-tight">Inventário GEE</h1>
            <p className="text-xs text-muted-foreground">Protocolo GHG · Gestão de Emissões de Gases de Efeito Estufa</p>
          </div>
        </div>
      </header>

      <main className="container py-8 space-y-8">
        <EmissionsSummary sources={sources} />

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList>
            <TabsTrigger value="overview">Visão Geral</TabsTrigger>
            <TabsTrigger value="inventory">Inventário Completo</TabsTrigger>
            <TabsTrigger value="targets">Metas & Ações</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <EmissionsChart sources={sources} />
          </TabsContent>

          <TabsContent value="inventory">
            <InventoryTable sources={sources} />
          </TabsContent>

          <TabsContent value="targets" className="space-y-6">
            <ReductionTargets targets={targets} sources={sources} />
            <ReductionActions actions={actions} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default Index;
