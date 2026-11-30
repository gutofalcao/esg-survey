import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { CompanyInfo, CONSOLIDATION_LABELS, ALL_YEARS, YEARS, type ConsolidationApproach } from "@/data/ghgData";
import { Building2, Save, Plus, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import OrgLogoUpload from "@/components/OrgLogoUpload";

interface Props {
  companyInfo: CompanyInfo;
  onSave: (info: CompanyInfo) => void;
}

export default function CompanyInfoForm({ companyInfo, onSave }: Props) {
  const { toast } = useToast();
  const [info, setInfo] = useState<CompanyInfo>({
    ...companyInfo,
    inventoryYears: companyInfo.inventoryYears?.length ? [...companyInfo.inventoryYears] : [...YEARS],
  });
  const [yearToAdd, setYearToAdd] = useState<string>("");

  const sortedYears = [...info.inventoryYears].sort((a, b) => a - b);
  const availableToAdd = ALL_YEARS.filter(y => !info.inventoryYears.includes(y));

  const addYear = (y: number) => {
    if (info.inventoryYears.includes(y)) return;
    setInfo(p => ({ ...p, inventoryYears: [...p.inventoryYears, y].sort((a, b) => a - b) }));
  };

  const removeYear = (y: number) => {
    setInfo(p => {
      const next = p.inventoryYears.filter(x => x !== y);
      const baseYear = next.includes(p.baseYear) ? p.baseYear : (next[0] ?? p.baseYear);
      return { ...p, inventoryYears: next, baseYear };
    });
  };

  const handleSave = () => {
    if (info.inventoryYears.length === 0) {
      toast({ title: "Selecione pelo menos um ano", description: "Adicione ao menos um ano de inventário.", variant: "destructive" });
      return;
    }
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
        <OrgLogoUpload />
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
                {sortedYears.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Responsável pelo Inventário</Label>
            <Input value={info.responsiblePerson} onChange={e => setInfo(p => ({ ...p, responsiblePerson: e.target.value }))} placeholder="Nome do responsável" />
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-border">
          <Label>Anos do Inventário</Label>
          <p className="text-xs text-muted-foreground">
            Adicione livremente os anos que sua organização irá monitorar. Estes anos aparecerão em todos os formulários, no monitoramento e nos comparativos entre anos.
          </p>
          <div className="flex flex-wrap gap-2">
            {sortedYears.map(y => (
              <Badge key={y} variant="secondary" className="gap-1 pr-1 text-sm">
                {y}
                <button
                  type="button"
                  onClick={() => removeYear(y)}
                  className="ml-1 rounded-sm hover:bg-destructive/20 p-0.5"
                  aria-label={`Remover ${y}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
            {sortedYears.length === 0 && (
              <span className="text-xs text-muted-foreground">Nenhum ano selecionado.</span>
            )}
          </div>
          <div className="flex items-end gap-2 pt-1">
            <div className="flex-1 max-w-[200px] space-y-1">
              <Label className="text-xs text-muted-foreground">Adicionar ano</Label>
              <Select value={yearToAdd} onValueChange={setYearToAdd}>
                <SelectTrigger><SelectValue placeholder="Selecione um ano..." /></SelectTrigger>
                <SelectContent>
                  {availableToAdd.length === 0 && (
                    <div className="px-2 py-1.5 text-xs text-muted-foreground">Todos os anos já adicionados</div>
                  )}
                  {availableToAdd.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1"
              disabled={!yearToAdd}
              onClick={() => { if (yearToAdd) { addYear(Number(yearToAdd)); setYearToAdd(""); } }}
            >
              <Plus className="h-4 w-4" /> Adicionar
            </Button>
          </div>
        </div>

        <Button onClick={handleSave} className="gap-2">
          <Save className="h-4 w-4" /> Salvar Informações
        </Button>
      </CardContent>
    </Card>
  );
}
