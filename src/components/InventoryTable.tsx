import { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmissionSource, YEARS as DEFAULT_YEARS, getVariation, getCategoryLabel, type GHGGas } from "@/data/ghgData";
import { recalculateYears } from "@/lib/emissionMath";
import { scope2SourceYear } from "@/lib/scope2";
import { Pencil, Check, X, Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface Props {
  sources: EmissionSource[];
  onUpdateSource?: (source: EmissionSource) => Promise<void>;
  onRemoveSource?: (id: string) => Promise<void>;
  years?: number[];
}

const scopeBadgeClass: Record<number, string> = {
  1: "bg-scope1/15 text-scope1 border-scope1/30",
  2: "bg-scope2/15 text-scope2 border-scope2/30",
  3: "bg-scope3/15 text-scope3 border-scope3/30",
};

interface EditState {
  id: string;
  source: string;
  gas: string;
  emissionFactor: number;
  years: Record<number, { activityData: number; emission: number }>;
}

export default function InventoryTable({ sources, onUpdateSource, onRemoveSource, years }: Props) {
  const YEARS = (years && years.length > 0 ? [...years] : [...DEFAULT_YEARS]).sort((a, b) => a - b);
  const firstYear = YEARS[0];
  const lastYear = YEARS[YEARS.length - 1];
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editState, setEditState] = useState<EditState | null>(null);

  const startEdit = useCallback((item: EmissionSource) => {
    setEditingId(item.id);
    setEditState({
      id: item.id,
      source: item.source,
      gas: item.gas,
      emissionFactor: item.emissionFactor,
      years: Object.fromEntries(YEARS.map(y => [y, { activityData: item.years[y]?.activityData ?? 0, emission: item.years[y]?.emission ?? 0 }])),
    });
  }, [YEARS]);

  const cancelEdit = useCallback(() => {
    setEditingId(null);
    setEditState(null);
  }, []);

  const saveEdit = useCallback(async () => {
    if (!editState || !onUpdateSource) return;
    const original = sources.find(s => s.id === editState.id);
    if (!original) return;

    // Só recalcula o que foi editado, na unidade do fator da fonte
    const updatedYears = recalculateYears(original, {
      emissionFactor: editState.emissionFactor,
      activity: Object.fromEntries(Object.entries(editState.years).map(([year, data]) => [year, data.activityData])),
    });

    await onUpdateSource({
      ...original,
      source: editState.source,
      gas: editState.gas as GHGGas,
      emissionFactor: editState.emissionFactor,
      years: { ...original.years, ...updatedYears },
    });
    toast({ title: "Fonte atualizada com sucesso" });
    cancelEdit();
  }, [editState, sources, onUpdateSource, cancelEdit]);

  const handleRemove = useCallback(async (id: string) => {
    if (!onRemoveSource) return;
    await onRemoveSource(id);
    toast({ title: "Fonte removida" });
  }, [onRemoveSource]);

  const updateActivityData = (year: number, value: number) => {
    if (!editState) return;
    setEditState(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: { ...prev.years[year], activityData: value },
        },
      };
    });
  };

  const grouped = [1, 2, 3].map(scope => ({
    scope,
    items: sources.filter(s => s.scope === scope && !s.isBiomass),
  }));

  const biomass = sources.filter(s => s.isBiomass);
  const editable = !!onUpdateSource;

  return (
    <Card className="animate-fade-in" style={{ animationDelay: "300ms" }}>
      <CardHeader>
        <CardTitle className="font-display">Inventário de Emissões GEE — Protocolo GHG</CardTitle>
        <p className="text-xs text-muted-foreground">
          {editable
            ? "Clique no ícone de lápis para editar uma fonte inline. Os valores de emissão são recalculados automaticamente."
            : "Emissão (tCO₂e) = Dado de Atividade × Fator de Emissão × GWP, convertida conforme a unidade do fator"}
        </p>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Escopo</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead>Fonte</TableHead>
              <TableHead>Gás</TableHead>
              <TableHead className="text-right">Fator Emissão</TableHead>
              {YEARS.map(y => (
                <TableHead key={y} className="text-right">{y}<br /><span className="text-[10px] text-muted-foreground">Atividade → localização / mercado</span></TableHead>
              ))}
              <TableHead className="text-right">Variação</TableHead>
              {editable && <TableHead className="text-center w-20">Ações</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {grouped.map(group =>
              group.items.map((item, idx) => {
                const isEditing = editingId === item.id;
                const variation = getVariation(
                  item.years[lastYear]?.emission || 0,
                  item.years[firstYear]?.emission || 0
                );

                return (
                  <TableRow key={item.id} className={isEditing ? "bg-accent/30" : ""}>
                    {idx === 0 && (
                      <TableCell rowSpan={group.items.length} className="align-top font-medium">
                        <Badge variant="outline" className={scopeBadgeClass[group.scope]}>
                          Escopo {group.scope}
                        </Badge>
                      </TableCell>
                    )}
                    <TableCell className="text-sm">{getCategoryLabel(item.scope, item.categoryId)}</TableCell>

                    {/* Source name */}
                    <TableCell className="text-sm">
                      {isEditing ? (
                        <Input
                          value={editState?.source || ""}
                          onChange={e => setEditState(prev => prev ? { ...prev, source: e.target.value } : prev)}
                          className="h-7 text-sm w-32"
                        />
                      ) : item.source}
                    </TableCell>

                    {/* Gas */}
                    <TableCell className="text-xs font-mono">
                      {isEditing ? (
                        <Input
                          value={editState?.gas || ""}
                          onChange={e => setEditState(prev => prev ? { ...prev, gas: e.target.value } : prev)}
                          className="h-7 text-xs w-16 font-mono"
                        />
                      ) : item.gas}
                    </TableCell>

                    {/* Emission Factor */}
                    <TableCell className="text-right text-xs">
                      {isEditing ? (
                        <Input
                          type="number"
                          step="any"
                          value={editState?.emissionFactor ?? 0}
                          onChange={e => setEditState(prev => prev ? { ...prev, emissionFactor: parseFloat(e.target.value) || 0 } : prev)}
                          className="h-7 text-xs w-20 text-right"
                        />
                      ) : (
                        <span>{item.emissionFactor}</span>
                      )}
                    </TableCell>

                    {/* Year columns: activity data → emission */}
                    {YEARS.map(y => {
                      const yearData = isEditing ? editState?.years[y] : item.years[y];
                      const actData = yearData?.activityData || 0;
                      const recalculated: EmissionSource["years"][number] | undefined = isEditing && editState
                        ? recalculateYears(item, { emissionFactor: editState.emissionFactor, activity: { [y]: actData } })[y]
                        : yearData;
                      const emission = recalculated?.emission || 0;
                      const marketEmission = item.scope === 2
                        ? isEditing ? recalculated?.marketEmission : scope2SourceYear(item, y).marketEmission
                        : undefined;

                      return (
                        <TableCell key={y} className="text-right">
                          {isEditing ? (
                            <div className="flex flex-col items-end gap-0.5">
                              <Input
                                type="number"
                                step="any"
                                value={actData}
                                onChange={e => updateActivityData(y, parseFloat(e.target.value) || 0)}
                                className="h-7 text-xs w-24 text-right"
                              />
                              <span className="text-[10px] text-muted-foreground tabular-nums">
                                L: {emission.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} tCO₂e
                                {item.scope === 2 && <><br />M: {marketEmission == null ? "não informado" : `${marketEmission.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} tCO₂e`}</>}
                              </span>
                            </div>
                          ) : (
                            <div className="flex flex-col items-end">
                              <span className="text-[10px] text-muted-foreground tabular-nums">{actData.toLocaleString("pt-BR")} {item.inputUnit}</span>
                              <span className="tabular-nums font-medium">{(yearData?.emission || 0).toLocaleString("pt-BR")}{item.scope === 2 && " (L)"}</span>
                              {item.scope === 2 && <span className="text-[10px] text-muted-foreground tabular-nums">{marketEmission == null ? "Mercado não informado" : `${marketEmission.toLocaleString("pt-BR")} (M)`}</span>}
                            </div>
                          )}
                        </TableCell>
                      );
                    })}

                    <TableCell className={`text-right text-sm font-medium ${variation < 0 ? "text-primary" : variation > 0 ? "text-destructive" : ""}`}>
                      {variation < 0 ? "↓" : variation > 0 ? "↑" : "–"} {Math.abs(variation).toFixed(1)}%
                    </TableCell>

                    {editable && (
                      <TableCell className="text-center">
                        {isEditing ? (
                          <div className="flex items-center gap-1 justify-center">
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-primary" onClick={saveEdit}>
                              <Check className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" onClick={cancelEdit}>
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 justify-center">
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startEdit(item)}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive/70 hover:text-destructive" onClick={() => handleRemove(item.id)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })
            )}

            {biomass.length > 0 && (
              <>
                <TableRow>
                  <TableCell colSpan={5 + YEARS.length + 1 + (editable ? 1 : 0)} className="bg-muted/50 font-display font-semibold text-sm">
                    Emissões de CO₂ Biogênico (fora do total)
                  </TableCell>
                </TableRow>
                {biomass.map(item => {
                  const variation = getVariation(
                    item.years[lastYear]?.emission || 0,
                    item.years[firstYear]?.emission || 0
                  );
                  return (
                    <TableRow key={item.id} className="text-muted-foreground">
                      <TableCell>
                        <Badge variant="outline" className="border-dashed">Biomassa</Badge>
                      </TableCell>
                      <TableCell className="text-sm">{getCategoryLabel(item.scope, item.categoryId)}</TableCell>
                      <TableCell className="text-sm">{item.source}</TableCell>
                      <TableCell className="text-xs font-mono">{item.gas}</TableCell>
                      <TableCell className="text-right text-xs">{item.emissionFactor}</TableCell>
                      {YEARS.map(y => (
                        <TableCell key={y} className="text-right tabular-nums">
                          {(item.years[y]?.emission || 0).toLocaleString("pt-BR")}
                        </TableCell>
                      ))}
                      <TableCell className="text-right text-sm">
                        {variation < 0 ? "↓" : variation > 0 ? "↑" : "–"} {Math.abs(variation).toFixed(1)}%
                      </TableCell>
                      {editable && <TableCell />}
                    </TableRow>
                  );
                })}
              </>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
