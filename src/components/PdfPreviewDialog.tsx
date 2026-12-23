import { lazy, Suspense, useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, Loader2, FileDown, X } from "lucide-react";
import { exportInventoryPdf } from "@/utils/exportPdf";
import { deliverFile } from "@/lib/deliverFile";
const PdfPagePreview = lazy(() => import("@/components/PdfPagePreview"));
import type {
  EmissionSource, ReductionAction, ReductionTarget, CompanyInfo,
} from "@/data/ghgData";

interface ProductionRecord { year: number; volume: number; unit: string; }
interface CertificateRecord {
  file_name: string; certificate_type: string; issuing_body: string;
  issue_date: string | null; expiry_date: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: {
    sources: EmissionSource[];
    actions: ReductionAction[];
    targets: ReductionTarget[];
    companyInfo: CompanyInfo;
    production?: ProductionRecord[];
    certificates?: CertificateRecord[];
  };
}

export function PdfPreviewDialog({ open, onOpenChange, data }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("inventario.pdf");
  const [loading, setLoading] = useState(false);
  const [blob, setBlob] = useState<Blob | null>(null);

  useEffect(() => {
    if (!open) return;
    let revokeUrl: string | null = null;
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const result = await exportInventoryPdf(data, { mode: "blob" });
        if (cancelled) {
          if (result?.url) URL.revokeObjectURL(result.url);
          return;
        }
        if (result?.url) {
          revokeUrl = result.url;
          setUrl(result.url);
          setFileName(result.fileName);
          setBlob(result.blob ?? null);
        }
      } catch {
        if (!cancelled) { setUrl(null); setBlob(null); }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      if (revokeUrl) URL.revokeObjectURL(revokeUrl);
      setUrl(null);
      setBlob(null);
    };
  }, [open, data]);

  const handleDownload = () => {
    if (blob) void deliverFile(blob, fileName);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl w-[95vw] h-[92vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-5 py-3 border-b shrink-0">
          <DialogTitle className="flex items-center gap-2 text-base">
            <FileDown className="h-4 w-4 text-primary" />
            Pré-visualização do Relatório PDF
          </DialogTitle>
          <DialogDescription className="sr-only">Prévia de todas as páginas do relatório, com opção de baixar o arquivo.</DialogDescription>
        </DialogHeader>

        <div className="flex-1 min-h-0 bg-muted/40">
          {loading && (
            <div className="h-full flex flex-col items-center justify-center gap-3 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm">Gerando prévia do documento...</p>
            </div>
          )}
          {!loading && blob && (
            <Suspense fallback={<div className="flex justify-center p-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}>
              <PdfPagePreview blob={blob} />
            </Suspense>
          )}
          {!loading && !url && (
            <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
              Não foi possível gerar a prévia. Feche e tente novamente.
            </div>
          )}
        </div>

        <DialogFooter className="px-5 py-3 border-t shrink-0 flex-row sm:justify-between items-center gap-2">
          <p className="text-xs text-muted-foreground truncate">
            {fileName}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="gap-2">
              <X className="h-4 w-4" />
              Fechar
            </Button>
            <Button size="sm" onClick={handleDownload} disabled={!blob || loading} className="gap-2">
              <Download className="h-4 w-4" />
              Baixar PDF
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
