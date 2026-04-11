import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CompanyInfo, CONSOLIDATION_LABELS, YEARS, type ConsolidationApproach } from "@/data/ghgData";
import { Building2, Save } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Props {
  companyInfo: CompanyInfo;
  onSave: (info: CompanyInfo) => void;
}

export default function CompanyInfoForm({ companyInfo, onSave }: Props) {
  const { toast } = useToast();
  const [info, setInfo] = useState<CompanyInfo>(companyInfo);

  const handleSave = () => {
    onSave(info);
    toast({ title: "Informações salvas", description: "Dados da organização atualizados." });
  };

  return (
    <Card className="animate-fade-in">
      <CardHeader>
        <CardTitle className="font-display flex items-center gap-2">
          <Building2 className="h-5 w-5 text-primary" />
          Informações da Organização
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Defina os limites organizacionais e temporais conforme GHG Protocol (Corporate Standard)
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Nome da Organização</Label>
            <Input value={info.name} onChange={e => setInfo(p => ({ ...p, name: e.target.value }))} placeholder="Nome da empresa" />
          </div>
          <div className="space-y-2">
            <Label>CNPJ</Label>
            <Input value={info.cnpj} onChange={e => setInfo(p => ({ ...p, cnpj: e.target.value }))} placeholder="00.000.000/0000-00" />
          </div>
          <div className="space-y-2">
            <Label>Setor de Atuação</Label>
            <Input value={info.sector} onChange={e => setInfo(p => ({ ...p, sector: e.target.value }))} placeholder="Ex: Indústria, Serviços, Agro..." />
          </div>
          <div className="space-y-2">
            <Label>Abordagem de Consolidação</Label>
            <Select value={info.consolidationApproach} onValueChange={v => setInfo(p => ({ ...p, consolidationApproach: v as ConsolidationApproach }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(CONSOLIDATION_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Ano Base</Label>
            <Select value={String(info.baseYear)} onValueChange={v => setInfo(p => ({ ...p, baseYear: Number(v) }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {YEARS.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Responsável pelo Inventário</Label>
            <Input value={info.responsiblePerson} onChange={e => setInfo(p => ({ ...p, responsiblePerson: e.target.value }))} placeholder="Nome do responsável" />
          </div>
        </div>
        <Button onClick={handleSave} className="gap-2">
          <Save className="h-4 w-4" /> Salvar Informações
        </Button>
      </CardContent>
    </Card>
  );
}
