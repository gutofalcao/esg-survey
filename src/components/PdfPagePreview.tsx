import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export default function PdfPagePreview({ blob }: { blob: Blob }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [document, setDocument] = useState<pdfjs.PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let task: pdfjs.PDFDocumentLoadingTask | undefined;
    setDocument(null);
    setPageNumber(1);
    setLoading(true);
    setError(false);
    void (async () => {
      try {
        const data = new Uint8Array(await blob.arrayBuffer());
        if (cancelled) return;
        task = pdfjs.getDocument({ data });
        const loaded = await task.promise;
        if (!cancelled) setDocument(loaded);
      } catch {
        if (!cancelled) { setError(true); setLoading(false); }
      }
    })();
    return () => { cancelled = true; void task?.destroy(); };
  }, [blob]);

  useEffect(() => {
    if (!document) return;
    let cancelled = false;
    let renderTask: pdfjs.RenderTask | undefined;
    setLoading(true);
    setError(false);
    void (async () => {
      try {
        const page = await document.getPage(pageNumber);
        const canvas = canvasRef.current;
        if (cancelled || !canvas) return;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas indisponível");
        const viewport = page.getViewport({ scale: 1.8 });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        renderTask = page.render({ canvasContext: context, viewport });
        await renderTask.promise;
        if (!cancelled) setLoading(false);
      } catch {
        if (!cancelled) { setError(true); setLoading(false); }
      }
    })();
    return () => { cancelled = true; renderTask?.cancel(); };
  }, [document, pageNumber]);

  return <div className="flex h-full flex-col">
    <div className="flex shrink-0 items-center justify-center gap-4 border-b bg-card px-3 py-2">
      <Button variant="outline" size="icon" className="h-8 w-8" title="Página anterior" aria-label="Página anterior" disabled={!document || pageNumber === 1 || loading} onClick={() => setPageNumber(value => value - 1)}><ChevronLeft className="h-4 w-4" /></Button>
      <p className="min-w-28 text-center text-sm tabular-nums" aria-live="polite">{document ? `Página ${pageNumber} de ${document.numPages}` : "Carregando…"}</p>
      <Button variant="outline" size="icon" className="h-8 w-8" title="Próxima página" aria-label="Próxima página" disabled={!document || pageNumber === document.numPages || loading} onClick={() => setPageNumber(value => value + 1)}><ChevronRight className="h-4 w-4" /></Button>
    </div>
    <div className="relative flex-1 overflow-auto p-3 sm:p-5">
      {loading && <div className="flex justify-center py-4"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}
      {error && <p role="alert" className="py-6 text-center text-sm text-muted-foreground">Não foi possível exibir esta página. O PDF continua disponível para download.</p>}
      <canvas ref={canvasRef} aria-label={`Página ${pageNumber} do relatório PDF`} className={`mx-auto h-auto w-full max-w-3xl shadow-sm ${loading || error ? "hidden" : "block"}`} />
    </div>
  </div>;
}