import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Download, FileSpreadsheet, AlertTriangle } from "lucide-react";
import {
  EmissionSource, GHG_GASES, SCOPE1_CATEGORIES, SCOPE2_CATEGORIES, SCOPE3_CATEGORIES,
} from "@/data/ghgData";
import { useReferenceData } from "@/hooks/useReferenceData";
import { IMPORT_HEADERS, ImportResult, mergeImportedSource, parseImportRows, sourceMatchKey } from "@/lib/importSources";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  sources: EmissionSource[];
  years: number[];
  onAddSource: (s: EmissionSource | EmissionSource[]) => Promise<boolean>;
  onUpdateSource: (s: EmissionSource) => Promise<boolean>;
}

async function downloadTemplate(years: number[], getGwp: (gas: (typeof GHG_GASES)[number]) => number) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();

  const imp = XLSX.utils.aoa_to_sheet([[...IMPORT_HEADERS]]);
  imp["!cols"] = IMPORT_HEADERS.map(h => ({ wch: Math.max(14, h.length + 4) }));
  XLSX.utils.book_append_sheet(wb, imp, "Importacao");

  const instr = XLSX.utils.aoa_to_sheet([
    ["COMO PREENCHER A ABA \"Importacao\""],
    [""],
    ["• Uma linha por fonte de emissão e por ano. Para 3 anos da mesma fonte, repita a linha 3 vezes mudando Ano e Dado de atividade."],
    ["• Escopo: 1, 2 ou 3. Categoria: nome ou código da aba \"Categorias\" (no Escopo 3 também vale só o número, ex.: 6)."],
    ["• Gás: CO2, CH4, N2O, HFCs, PFCs, SF6 ou NF3. GWP em branco = valor padrão do gás (aba \"Gases e GWP\")."],
    ["• Fator de emissão: a \"Unidade do fator\" define a conta. Em kg (ex.: kgCO2/L): Emissão = (Dado × FE × GWP) ÷ 1000. Em t (ex.: tCO2/MWh, tCO2e/t): Emissão = Dado × FE × GWP, sem dividir."],
    ["• Se a \"Unidade do dado\" for tCO2e, o valor já é a emissão e entra sem conversão (use fator 1)."],
    ["• Biomassa (S/N): marque S somente na linha do CO₂ biogênico (etanol, lenha, bagaço), reportado separado. O CH₄ e o N₂O da mesma queima vão em outra linha, com N, pois entram no Escopo 1."],
    [`• Ano: precisa estar entre os anos do inventário da empresa (${years.join(", ") || "configure em Empresa"}).`],
    ["• Use vírgula para decimais (2,603) e ponto só para milhar (1.250). A \"Unidade do dado\" e a \"Unidade do fator\" são obrigatórias."],
    ["• Escopo 2: o Fator de emissão representa localização. Preencha Fator de mercado (tCO2/MWh) somente com dado contratual e identifique o Instrumento de mercado; em branco, o mercado fica não informado."],
    ["• Se a fonte já existir (mesmo escopo, categoria, nome e gás), os anos importados substituem os mesmos anos dela; a unidade, a unidade do fator e o GWP precisam ser iguais."],
    [""],
    ["Exemplo (não preencha esta aba; use a aba Importacao):"],
    [...IMPORT_HEADERS],
    [1, "Combustão Estacionária", "Caldeira de forjamento", "Gás natural do forno", "CO2", "m3", "2,052", "kgCO2/m3", "", "N", "MCTI / IPCC 2006", years[0] ?? 2025, "125.000", "", ""],
  ]);
  instr["!cols"] = [{ wch: 120 }];
  XLSX.utils.book_append_sheet(wb, instr, "Instruções");

  const cats = [
    ["Escopo", "Código", "Nome"],
    ...SCOPE1_CATEGORIES.map(c => [1, c.id, c.label]),
    ...SCOPE2_CATEGORIES.map(c => [2, c.id, c.label]),
    ...SCOPE3_CATEGORIES.map(c => [3, c.id, c.label]),
  ];
  const catSheet = XLSX.utils.aoa_to_sheet(cats);
  catSheet["!cols"] = [{ wch: 8 }, { wch: 28 }, { wch: 52 }];
  XLSX.utils.book_append_sheet(wb, catSheet, "Categorias");

  const gwp = XLSX.utils.aoa_to_sheet([["Gás", "GWP usado quando a célula fica em branco"], ...GHG_GASES.map(gas => [gas, getGwp(gas)]), [], ["HFCs e PFCs: informe o GWP do gás exato; o padrão vale para HFC-134a e PFC-14."]]);
  XLSX.utils.book_append_sheet(wb, gwp, "Gases e GWP");

  XLSX.writeFile(wb, "Modelo_Importacao_Inventario_GEE.xlsx");
}

export default function ImportSpreadsheetDialog({ open, onOpenChange, sources, years, onAddSource, onUpdateSource }: Props) {
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [importing, setImporting] = useState(false);

  const { getGwp } = useReferenceData();
  const existing = new Map(sources.map(s => [sourceMatchKey(s), s]));
  const plan = (result?.sources ?? []).map(imported => {
    const match = existing.get(sourceMatchKey(imported));
    return { imported, match, merged: match ? mergeImportedSource(match, imported) : null };
  });
  const creates = plan.filter(p => !p.match).map(p => p.imported);
  const merges = plan.flatMap(p => p.merged ? [p.merged] : []);
  const conflicts = plan.filter(p => p.match && !p.merged);
  const total = creates.length + merges.length;

  const reset = () => { setFileName(""); setResult(null); };

  const handleFile = async (file: File) => {
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer());
      const sheetName = wb.SheetNames.find(n => n.toLowerCase().startsWith("importa")) ?? wb.SheetNames[0];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName], { defval: "" });
      setFileName(file.name);
      setResult(parseImportRows(rows, years, undefined, getGwp));
    } catch {
      toast({ title: "Não foi possível ler a planilha", description: "Use o modelo de importação em formato .xlsx.", variant: "destructive" });
    }
  };

  const handleImport = async () => {
    if (!total) return;
    setImporting(true);
    try {
      // Fontes novas entram todas juntas ou nenhuma entra; reenviar a planilha depois de uma falha não duplica nada.
      const failed: string[] = [];
      if (creates.length && !(await onAddSource(creates))) failed.push(...creates.map(s => s.source));
      for (const source of merges) if (!(await onUpdateSource(source))) failed.push(source.source);
      if (failed.length) {
        toast({ title: `${failed.length} de ${total} fonte(s) não importada(s)`, description: `${failed.slice(0, 5).join(", ")}${failed.length > 5 ? "…" : ""}. Selecione a planilha de novo para tentar outra vez.`, variant: "destructive" });
        setResult(null);
        return;
      }
      toast({ title: "Importação concluída", description: `${creates.length} fonte(s) criada(s), ${merges.length} atualizada(s).` });
      reset();
      onOpenChange(false);
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={o => { if (importing) return; if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar dados da planilha</DialogTitle>
          <DialogDescription>
            Lance de uma vez as fontes de emissão e os dados de atividade de todos os anos a partir do modelo Excel.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <Button variant="outline" className="gap-2" onClick={() => downloadTemplate(years, getGwp)}>
              <Download className="h-4 w-4" />Baixar modelo de importação
            </Button>
            <label className="inline-flex">
              <input
                type="file"
                accept=".xlsx,.xls"
                disabled={importing}
                className="peer sr-only"
                aria-label="Planilha para importar"
                onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }}
              />
              <span className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium cursor-pointer hover:bg-primary/90 peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2">
                <FileSpreadsheet className="h-4 w-4" />Selecionar planilha
              </span>
            </label>
          </div>

          {result && (
            <div className="rounded-md border border-border p-4 space-y-3">
              <p className="text-sm font-medium">{fileName}</p>
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant="secondary">{result.rowsRead} linha(s) lida(s)</Badge>
                <Badge>{creates.length} fonte(s) nova(s)</Badge>
                <Badge variant="outline">{merges.length} fonte(s) existente(s) atualizada(s)</Badge>
                {result.errors.length > 0 && <Badge variant="destructive">{result.errors.length} linha(s) com erro</Badge>}
              </div>
              {conflicts.length > 0 && (
                <p className="rounded bg-destructive/5 p-3 text-xs">
                  Não serão importadas, pois já existem com outra unidade, unidade de fator ou GWP: {conflicts.map(c => c.imported.source).join(", ")}.
                </p>
              )}
              {result.errors.length > 0 && (
                <div className="max-h-48 overflow-auto rounded bg-destructive/5 p-3 space-y-1">
                  <p className="text-xs font-medium flex items-center gap-1 text-destructive">
                    <AlertTriangle className="h-3.5 w-3.5" />As linhas abaixo não serão importadas:
                  </p>
                  {result.errors.map((e, i) => (
                    <p key={i} className="text-xs">Linha {e.row}: {e.message}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" disabled={importing} onClick={() => { reset(); onOpenChange(false); }}>Fechar</Button>
          <Button disabled={!total || importing} onClick={handleImport}>
            {importing ? "Importando..." : `Importar ${total} fonte(s)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
