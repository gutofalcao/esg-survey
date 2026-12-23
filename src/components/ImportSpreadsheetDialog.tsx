import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Download, FileSpreadsheet, AlertTriangle } from "lucide-react";
import {
  EmissionSource, DEFAULT_GWP, SCOPE1_CATEGORIES, SCOPE2_CATEGORIES, SCOPE3_CATEGORIES,
} from "@/data/ghgData";
import { IMPORT_HEADERS, ImportResult, parseImportRows, sourceMatchKey } from "@/lib/importSources";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  sources: EmissionSource[];
  years: number[];
  onAddSource: (s: EmissionSource) => Promise<void> | void;
  onUpdateSource: (s: EmissionSource) => Promise<void> | void;
}

async function downloadTemplate(years: number[]) {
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
    ["• Gás: CO2, CH4, N2O, HFCs, PFCs, SF6 ou NF3. GWP em branco = valor AR5 padrão do gás (aba \"Gases e GWP\")."],
    ["• Fator de emissão: a \"Unidade do fator\" define a conta. Em kg (ex.: kgCO2/L): Emissão = (Dado × FE × GWP) ÷ 1000. Em t (ex.: tCO2/MWh, tCO2e/t): Emissão = Dado × FE × GWP, sem dividir."],
    ["• Se a \"Unidade do dado\" for tCO2e, o valor já é a emissão e entra sem conversão (use fator 1)."],
    ["• Biomassa (S/N): marque S somente na linha do CO₂ biogênico (etanol, lenha, bagaço), reportado separado. O CH₄ e o N₂O da mesma queima vão em outra linha, com N, pois entram no Escopo 1."],
    [`• Ano: precisa estar entre os anos do inventário da empresa (${years.join(", ") || "configure em Empresa"}).`],
    ["• Números podem ter vírgula decimal (2,603) e ponto de milhar (1.250)."],
    ["• Escopo 2: o Fator de emissão representa localização. Preencha Fator de mercado (tCO2/MWh) somente com dado contratual e identifique o Instrumento de mercado; em branco, o mercado fica não informado."],
    ["• Se a fonte já existir (mesmo escopo, categoria, nome e gás), os anos importados atualizam os anos dela."],
    [""],
    ["Exemplo (não preencha esta aba; use a aba Importacao):"],
    [...IMPORT_HEADERS],
    [1, "Combustão Estacionária", "Caldeira de forjamento", "Gás natural do forno", "CO2", "m³", "2,0", "kgCO2/m³", "", "N", "MCTI 2024", years[0] ?? 2025, "125.000", "", ""],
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

  const gwp = XLSX.utils.aoa_to_sheet([["Gás", "GWP (AR5)"], ...Object.entries(DEFAULT_GWP)]);
  XLSX.utils.book_append_sheet(wb, gwp, "Gases e GWP");

  XLSX.writeFile(wb, "Modelo_Importacao_Inventario_GEE.xlsx");
}

export default function ImportSpreadsheetDialog({ open, onOpenChange, sources, years, onAddSource, onUpdateSource }: Props) {
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [importing, setImporting] = useState(false);

  const existing = new Map(sources.map(s => [sourceMatchKey(s), s]));
  const toMerge = result?.sources.filter(s => existing.has(sourceMatchKey(s))).length ?? 0;
  const toCreate = (result?.sources.length ?? 0) - toMerge;

  const reset = () => { setFileName(""); setResult(null); };

  const handleFile = async (file: File) => {
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer());
      const sheetName = wb.SheetNames.find(n => n.toLowerCase().startsWith("importa")) ?? wb.SheetNames[0];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName], { defval: "" });
      setFileName(file.name);
      setResult(parseImportRows(rows, years));
    } catch {
      toast({ title: "Não foi possível ler a planilha", description: "Use o modelo de importação em formato .xlsx.", variant: "destructive" });
    }
  };

  const handleImport = async () => {
    if (!result) return;
    setImporting(true);
    try {
      for (const s of result.sources) {
        const match = existing.get(sourceMatchKey(s));
        if (match) await onUpdateSource({ ...match, years: { ...match.years, ...s.years } });
        else await onAddSource(s);
      }
      toast({ title: "Importação concluída", description: `${toCreate} fonte(s) criada(s), ${toMerge} atualizada(s).` });
      reset();
      onOpenChange(false);
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar dados da planilha</DialogTitle>
          <DialogDescription>
            Lance de uma vez as fontes de emissão e os dados de atividade de todos os anos a partir do modelo Excel.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <Button variant="outline" className="gap-2" onClick={() => downloadTemplate(years)}>
              <Download className="h-4 w-4" />Baixar modelo de importação
            </Button>
            <label className="inline-flex">
              <input
                type="file"
                accept=".xlsx,.xls"
                className="sr-only"
                aria-label="Planilha para importar"
                onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }}
              />
              <span className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium cursor-pointer hover:bg-primary/90">
                <FileSpreadsheet className="h-4 w-4" />Selecionar planilha
              </span>
            </label>
          </div>

          {result && (
            <div className="rounded-md border border-border p-4 space-y-3">
              <p className="text-sm font-medium">{fileName}</p>
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant="secondary">{result.rowsRead} linha(s) lida(s)</Badge>
                <Badge>{toCreate} fonte(s) nova(s)</Badge>
                <Badge variant="outline">{toMerge} fonte(s) existente(s) atualizada(s)</Badge>
                {result.errors.length > 0 && <Badge variant="destructive">{result.errors.length} linha(s) com erro</Badge>}
              </div>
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
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Fechar</Button>
          <Button disabled={!result || result.sources.length === 0 || importing} onClick={handleImport}>
            {importing ? "Importando..." : `Importar ${result?.sources.length ?? 0} fonte(s)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
