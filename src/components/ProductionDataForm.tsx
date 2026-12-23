import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { YEARS } from "@/data/ghgData";
import { ProductionRecord } from "@/hooks/useProductionData";
import ConfirmDelete from "@/components/ConfirmDelete";
import { useOrganization } from "@/contexts/OrganizationContext";
import { Factory, Save } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface Props {
  production: ProductionRecord[];
  onUpsert: (record: Omit<ProductionRecord, "id">) => Promise<boolean>;
  onRemove: (id: string) => Promise<boolean>;
  years?: number[];
}

export default function ProductionDataForm({ production, onUpsert, onRemove, years: yearsProp }: Props) {
  const formYears = (yearsProp && yearsProp.length > 0 ? yearsProp : YEARS).slice().sort((a, b) => a - b);

  const { canWrite } = useOrganization();
  // Só guarda o que está sendo digitado; o valor gravado vem sempre dos dados carregados.
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [savingYear, setSavingYear] = useState<number | null>(null);

  const handleSave = async (year: number) => {
    const text = drafts[year];
    if (text === undefined) return;
    const volume = Number(text);
    if (text.trim() === "" || !Number.isFinite(volume) || volume <= 0) {
      toast({ title: "Informe um volume maior que zero", variant: "destructive" });
      return;
    }
    setSavingYear(year);
    const saved = await onUpsert({ year, volume, unit: "toneladas", description: "Produção anual" });
    setSavingYear(null);
    if (!saved) return;
    setDrafts(({ [year]: _saved, ...rest }) => rest);
    toast({ title: `Produção ${year} salva: ${volume.toLocaleString("pt-BR")} t` });
  };

  return (
    <Card className="animate-fade-in">
      <CardHeader>
        <CardTitle className="font-display flex items-center gap-2 text-base">
          <Factory className="h-5 w-5 text-primary" />
          Dados de Produção (Denominador de Intensidade)
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Informe o volume de produção anual em toneladas. Isso permite calcular a intensidade de emissões (tCO₂e/t produzida), 
          desacoplando o desempenho ambiental das variações de demanda do mercado.
        </p>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ano</TableHead>
              <TableHead>Volume (toneladas)</TableHead>
              <TableHead>Registrado</TableHead>
              <TableHead className="w-24">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {formYears.map(year => {
              const existing = production.find(p => p.year === year);
              return (
                <TableRow key={year}>
                  <TableCell className="font-medium">{year}</TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      placeholder="Ex: 50000"
                      disabled={!canWrite}
                      aria-label={`Produção de ${year} em toneladas`}
                      value={drafts[year] ?? (existing ? String(existing.volume) : "")}
                      onChange={e => setDrafts(prev => ({ ...prev, [year]: e.target.value }))}
                      className="min-w-32 max-w-[200px]"
                    />
                  </TableCell>
                  <TableCell>
                    {existing ? (
                      <span className="text-sm text-primary font-medium">
                        ✓ {existing.volume.toLocaleString("pt-BR")} t
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {canWrite && <div className="flex gap-1">
                      <Button size="icon" variant="ghost" disabled={drafts[year] === undefined || savingYear === year} onClick={() => handleSave(year)} title="Salvar" aria-label={`Salvar produção de ${year}`}>
                        <Save className="h-4 w-4" />
                      </Button>
                      {existing && <ConfirmDelete name={`Produção de ${year}`} className="h-10 w-10" onConfirm={() => onRemove(existing.id)} />}
                    </div>}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
