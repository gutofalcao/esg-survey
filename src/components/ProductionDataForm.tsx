import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { YEARS } from "@/data/ghgData";
import { ProductionRecord } from "@/hooks/useProductionData";
import { Factory, Save, Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface Props {
  production: ProductionRecord[];
  onUpsert: (record: Omit<ProductionRecord, "id">) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  years?: number[];
}

export default function ProductionDataForm({ production, onUpsert, onRemove, years: yearsProp }: Props) {
  const formYears = (yearsProp && yearsProp.length > 0 ? yearsProp : YEARS).slice().sort((a, b) => a - b);

  const [values, setValues] = useState<Record<number, string>>(() => {
    const init: Record<number, string> = {};
    formYears.forEach(yr => {
      const existing = production.find(p => p.year === yr);
      init[yr] = existing ? String(existing.volume) : "";
    });
    return init;
  });

  const handleSave = async (year: number) => {
    const vol = parseFloat(values[year]);
    if (isNaN(vol) || vol < 0) {
      toast({ title: "Informe um volume válido", variant: "destructive" });
      return;
    }
    await onUpsert({ year, volume: vol, unit: "toneladas", description: "Produção anual" });
    toast({ title: `Produção ${year} salva: ${vol.toLocaleString("pt-BR")} t` });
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
                      value={values[year] || ""}
                      onChange={e => setValues(prev => ({ ...prev, [year]: e.target.value }))}
                      className="max-w-[200px]"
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
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" onClick={() => handleSave(year)} title="Salvar">
                        <Save className="h-4 w-4" />
                      </Button>
                      {existing && (
                        <Button size="icon" variant="ghost" className="text-destructive" onClick={() => onRemove(existing.id)} title="Remover">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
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
