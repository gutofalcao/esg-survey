import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { Database, Plus, Pencil, Power } from "lucide-react";
import { referencePayload } from "@/lib/referencePayload";
import { useReferenceData } from "@/hooks/useReferenceData";

type Value = string | number | boolean | null;
type Row = Record<string, Value>;
type TableName = "ref_emission_factors" | "ref_grid_factors" | "ref_gwp_values" | "ref_methodology_sources";

const CATEGORY_LABELS: Record<string, string> = {
  fossil_liquid: "Fóssil líquido",
  fossil_gas: "Fóssil gasoso",
  fossil_solid: "Fóssil sólido",
  biomass: "Biomassa",
};

const fmt = (n: number, d = 6) =>
  Number(n).toLocaleString("pt-BR", { maximumFractionDigits: d });

export default function ReferenceDataManager() {
  const ref = useReferenceData();
  const [editing, setEditing] = useState<{ table: TableName; row: Row } | null>(null);
  const [saving, setSaving] = useState(false);

  const openNew = (table: TableName) => {
    const blanks: Record<TableName, Row> = {
      ref_emission_factors: { key: "", name: "", category: "fossil_liquid", unit: "L", density: "", co2_ef: "", ch4_ef: "", n2o_ef: "", co2_biogenic: "", source: "", version: "", notes: "" },
      ref_grid_factors: { year: new Date().getFullYear(), factor_tco2_mwh: "", source: "MCTI", notes: "" },
      ref_gwp_values: { gas: "", gwp: "", reference_set: "AR5", notes: "" },
      ref_methodology_sources: { name: "", publisher: "", version: "", url: "", notes: "" },
    };
    setEditing({ table, row: blanks[table] });
  };

  const save = async () => {
    if (!editing) return;
    const { table, row } = editing;
    const { payload, error: problem } = referencePayload(table, row);
    if (problem) {
      toast({ title: "Confira o registro", description: problem, variant: "destructive" });
      return;
    }
    setSaving(true);
    const { data, error } = row.id
      ? await supabase.from(table).update(payload as never).eq("id", String(row.id)).select("id")
      : await supabase.from(table).insert(payload as never).select("id");
    setSaving(false);
    if (error || !data.length) {
      toast({ title: "Não foi possível salvar", description: error?.code === "23505" ? "Já existe um registro com esta chave, ano ou gás." : "Confira sua permissão e tente novamente.", variant: "destructive" });
      return;
    }
    toast({ title: row.id ? "Registro atualizado" : "Registro criado" });
    setEditing(null);
    ref.reload();
  };

  const toggleActive = async (table: TableName, row: { id: string; is_active: boolean }) => {
    const { data, error } = await supabase.from(table).update({ is_active: !row.is_active } as never).eq("id", row.id).select("id");
    if (error || !data.length) {
      toast({ title: "Não foi possível alterar a situação", description: "Confira sua permissão e tente novamente.", variant: "destructive" });
      return;
    }
    toast({ title: row.is_active ? "Registro desativado" : "Registro reativado" });
    ref.reload();
  };

  const StatusCell = ({ table, row }: { table: TableName; row: { id: string; is_active: boolean } }) => (
    <TableCell>
      <div className="flex items-center gap-1">
        <Badge variant={row.is_active ? "secondary" : "outline"} className="text-[10px]">
          {row.is_active ? "Ativo" : "Inativo"}
        </Badge>
        <Button size="icon" variant="ghost" className="h-7 w-7" title="Editar" aria-label="Editar" onClick={() => setEditing({ table, row: { ...row } as Row })}>
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button size="icon" variant="ghost" className="h-7 w-7" title={row.is_active ? "Desativar" : "Reativar"} onClick={() => toggleActive(table, row)}>
          <Power className="h-3.5 w-3.5" />
        </Button>
      </div>
    </TableCell>
  );

  const field = (key: string, label: string, type: "text" | "number" = "text") => (
    <div className="space-y-1.5" key={key}>
      <Label htmlFor={`ref-${key}`} className="text-xs">{label}</Label>
      <Input
        id={`ref-${key}`}
        type={type}
        step="any"
        value={String(editing?.row[key] ?? "")}
        onChange={e => setEditing(p => p && ({ ...p, row: { ...p.row, [key]: e.target.value } }))}
      />
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Database className="h-4 w-4 text-primary" /> Bases de cálculo e fontes de referência
        </CardTitle>
        <CardDescription>
          Bases globais compartilhadas por todas as empresas. As atualizações valem para novos lançamentos —
          inventários já registrados mantêm os fatores usados na época, preservando a rastreabilidade.
          Toda alteração fica registrada no log de auditoria.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="fatores">
          <TabsList className="w-full">
            <TabsTrigger value="fatores" className="flex-1 text-xs">Fatores de emissão</TabsTrigger>
            <TabsTrigger value="sin" className="flex-1 text-xs">Fator do SIN</TabsTrigger>
            <TabsTrigger value="gwp" className="flex-1 text-xs">GWP dos gases</TabsTrigger>
            <TabsTrigger value="fontes" className="flex-1 text-xs">Fontes e metodologias</TabsTrigger>
          </TabsList>

          {/* ---- Fatores de emissão ---- */}
          <TabsContent value="fatores" className="space-y-3">
            <div className="flex justify-end">
              <Button size="sm" className="gap-2" onClick={() => openNew("ref_emission_factors")}>
                <Plus className="h-4 w-4" /> Novo fator
              </Button>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Insumo / combustível</TableHead>
                    <TableHead>Categoria</TableHead>
                    <TableHead>Unidade</TableHead>
                    <TableHead className="text-right">CO₂</TableHead>
                    <TableHead className="text-right">CH₄</TableHead>
                    <TableHead className="text-right">N₂O</TableHead>
                    <TableHead className="text-right">CO₂ biogênico</TableHead>
                    <TableHead>Fonte</TableHead>
                    <TableHead className="w-32">Situação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ref.factors.map(f => (
                    <TableRow key={f.id} className={f.is_active ? "" : "opacity-50"}>
                      <TableCell className="text-sm font-medium">{f.name}</TableCell>
                      <TableCell className="text-xs">{CATEGORY_LABELS[f.category] ?? f.category}</TableCell>
                      <TableCell className="text-xs">{f.unit}</TableCell>
                      <TableCell className="text-right font-mono text-xs">{fmt(f.co2_ef)}</TableCell>
                      <TableCell className="text-right font-mono text-xs">{fmt(f.ch4_ef)}</TableCell>
                      <TableCell className="text-right font-mono text-xs">{fmt(f.n2o_ef)}</TableCell>
                      <TableCell className="text-right font-mono text-xs">{f.co2_biogenic != null ? fmt(f.co2_biogenic) : "—"}</TableCell>
                      <TableCell className="text-[10px] text-muted-foreground">{f.source}</TableCell>
                      <StatusCell table="ref_emission_factors" row={f} />
                    </TableRow>
                  ))}
                  {!ref.loading && ref.factors.length === 0 && (
                    <TableRow><TableCell colSpan={9} className="text-center text-sm text-muted-foreground py-6">Nenhum fator cadastrado.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          {/* ---- Fator do SIN ---- */}
          <TabsContent value="sin" className="space-y-3">
            <div className="flex justify-end">
              <Button size="sm" className="gap-2" onClick={() => openNew("ref_grid_factors")}>
                <Plus className="h-4 w-4" /> Novo ano
              </Button>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ano</TableHead>
                  <TableHead className="text-right">tCO₂/MWh</TableHead>
                  <TableHead>Fonte</TableHead>
                  <TableHead>Observações</TableHead>
                  <TableHead className="w-32">Situação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ref.gridFactors.map(g => (
                  <TableRow key={g.id} className={g.is_active ? "" : "opacity-50"}>
                    <TableCell className="font-medium">{g.year}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{fmt(g.factor_tco2_mwh)}</TableCell>
                    <TableCell className="text-xs">{g.source}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{g.notes || "—"}</TableCell>
                    <StatusCell table="ref_grid_factors" row={g} />
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TabsContent>

          {/* ---- GWP ---- */}
          <TabsContent value="gwp" className="space-y-3">
            <div className="flex justify-end">
              <Button size="sm" className="gap-2" onClick={() => openNew("ref_gwp_values")}>
                <Plus className="h-4 w-4" /> Novo gás
              </Button>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Gás</TableHead>
                  <TableHead className="text-right">GWP (100 anos)</TableHead>
                  <TableHead>Conjunto de referência</TableHead>
                  <TableHead className="w-32">Situação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ref.gwpValues.map(v => (
                  <TableRow key={v.id} className={v.is_active ? "" : "opacity-50"}>
                    <TableCell className="font-medium text-sm">{v.gas}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{fmt(v.gwp, 0)}</TableCell>
                    <TableCell className="text-xs">{v.reference_set}</TableCell>
                    <StatusCell table="ref_gwp_values" row={v} />
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TabsContent>

          {/* ---- Fontes ---- */}
          <TabsContent value="fontes" className="space-y-3">
            <div className="flex justify-end">
              <Button size="sm" className="gap-2" onClick={() => openNew("ref_methodology_sources")}>
                <Plus className="h-4 w-4" /> Nova fonte
              </Button>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Publicado por</TableHead>
                  <TableHead>Versão</TableHead>
                  <TableHead>Link</TableHead>
                  <TableHead className="w-32">Situação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ref.sources.map(s => (
                  <TableRow key={s.id} className={s.is_active ? "" : "opacity-50"}>
                    <TableCell className="text-sm font-medium">{s.name}</TableCell>
                    <TableCell className="text-xs">{s.publisher || "—"}</TableCell>
                    <TableCell className="text-xs">{s.version || "—"}</TableCell>
                    <TableCell className="text-xs">
                      {s.url ? <a className="text-primary underline" href={s.url} target="_blank" rel="noreferrer">abrir</a> : "—"}
                    </TableCell>
                    <StatusCell table="ref_methodology_sources" row={s} />
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TabsContent>
        </Tabs>
      </CardContent>

      {/* ---- Diálogo de edição ---- */}
      <Dialog open={!!editing} onOpenChange={o => !o && setEditing(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-base">
              {editing?.row.id ? "Editar registro" : "Novo registro"}
            </DialogTitle>
          </DialogHeader>

          {editing?.table === "ref_emission_factors" && (
            <div className="grid grid-cols-2 gap-3">
              {field("key", "Identificador (sem espaços)")}
              {field("name", "Nome")}
              <div className="space-y-1.5">
                <Label className="text-xs">Categoria</Label>
                <Select
                  value={String(editing.row.category ?? "")}
                  onValueChange={v => setEditing(p => p && ({ ...p, row: { ...p.row, category: v } }))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(CATEGORY_LABELS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {field("unit", "Unidade (L, m3, kg, t)")}
              {field("density", "Densidade (kg/L)", "number")}
              {field("co2_ef", "Fator CO₂ (kg/unidade)", "number")}
              {field("ch4_ef", "Fator CH₄ (kg/unidade)", "number")}
              {field("n2o_ef", "Fator N₂O (kg/unidade)", "number")}
              {field("co2_biogenic", "CO₂ biogênico (kg/unidade)", "number")}
              {field("source", "Fonte")}
              {field("version", "Versão / ano")}
              {field("notes", "Observações")}
            </div>
          )}

          {editing?.table === "ref_grid_factors" && (
            <div className="grid grid-cols-2 gap-3">
              {field("year", "Ano", "number")}
              {field("factor_tco2_mwh", "Fator (tCO₂/MWh)", "number")}
              {field("source", "Fonte")}
              {field("notes", "Observações")}
            </div>
          )}

          {editing?.table === "ref_gwp_values" && (
            <div className="grid grid-cols-2 gap-3">
              {field("gas", "Gás")}
              {field("gwp", "GWP (100 anos)", "number")}
              {field("reference_set", "Conjunto (AR5, AR6)")}
              {field("notes", "Observações")}
            </div>
          )}

          {editing?.table === "ref_methodology_sources" && (
            <div className="grid grid-cols-2 gap-3">
              {field("name", "Nome")}
              {field("publisher", "Publicado por")}
              {field("version", "Versão")}
              {field("url", "Link")}
              {field("notes", "Observações")}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={save} disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
