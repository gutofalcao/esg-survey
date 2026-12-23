import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useOrganization, type Organization } from "@/contexts/OrganizationContext";
import { useClientReport } from "@/hooks/useClientReport";
import { useReferenceData } from "@/hooks/useReferenceData";
import { buildClientReport, clientReportIntensity } from "@/lib/clientReports";
import { loadOrgLogo } from "@/lib/orgLogo";
import { getScopeTotal, getTotalEmissions, getBiomassTotal } from "@/data/ghgData";
import { inventoryTotalByScope2Method, scope2YearTotals } from "@/lib/scope2";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PdfPreviewDialog } from "@/components/PdfPreviewDialog";
import { ArrowLeft, ArrowRight, FileText, Eye, Loader2, ImageIcon, Search, RefreshCw } from "lucide-react";

const fmt = (value: number) => value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function ReportContent({ org }: { org: Organization }) {
  const navigate = useNavigate();
  const { setCurrentOrg } = useOrganization();
  const [years, setYears] = useState<number[]>([...org.inventory_years].sort((a, b) => a - b));
  const [previewOpen, setPreviewOpen] = useState(false);
  const query = useClientReport(org.id);
  const { sinFactors, loading: referenceLoading } = useReferenceData();
  const logo = useQuery({ queryKey: ["report-logo", org.id, org.logo_path], queryFn: () => loadOrgLogo(org.logo_path) });
  const report = useMemo(() => query.data && years.length ? buildClientReport(org, query.data, years, sinFactors) : null, [org, query.data, years, sinFactors]);
  const missingYears = report?.companyInfo.inventoryYears.filter(year => !report.sources.some(source => source.years[year])) ?? [];
  const ready = report && report.sources.length > 0 && !missingYears.length && !query.isFetching && !query.isError && !referenceLoading && !logo.isPending && (!org.logo_path || logo.data);

  return <div className="space-y-6">
    <section className="flex flex-wrap items-start justify-between gap-5 border-b pb-6">
      <div className="flex min-w-0 items-start gap-4">
        <div className="flex h-20 w-28 shrink-0 items-center justify-center rounded-md border bg-card p-2">
          {logo.data ? <img src={logo.data.dataUrl} alt={`Logotipo de ${org.name}`} className="max-h-full max-w-full object-contain" /> : <ImageIcon className="h-7 w-7 text-muted-foreground" />}
        </div>
        <div className="min-w-0 space-y-1"><h2 className="break-words font-display text-xl font-bold">{org.name}</h2>
          <p className="text-sm text-muted-foreground">{org.cnpj ? `CNPJ: ${org.cnpj}` : "CNPJ não informado"}</p>
          <p className="break-words text-sm text-muted-foreground">{org.sector || "Setor não informado"}</p>
          <p className="text-xs text-muted-foreground">{logo.isPending ? "Carregando logotipo…" : logo.data ? "Logotipo cadastrado" : org.logo_path ? "Não foi possível carregar o logotipo" : "Logotipo não cadastrado"}</p>
        </div>
      </div>
      <Button variant="outline" size="sm" onClick={() => { setCurrentOrg(org.id); navigate("/"); }}><ArrowRight className="mr-2 h-4 w-4" />Abrir inventário</Button>
    </section>
    <section className="flex flex-wrap items-end justify-between gap-5">
      <fieldset className="space-y-3"><legend className="text-sm font-semibold">Anos do relatório</legend><div className="flex flex-wrap gap-4">
        {[...org.inventory_years].sort((a, b) => a - b).map(year => <Label key={year} className="flex items-center gap-2"><Checkbox checked={years.includes(year)} onCheckedChange={checked => setYears(previous => checked ? [...previous, year].sort((a, b) => a - b) : previous.filter(item => item !== year))} />{year}</Label>)}
        {!org.inventory_years.length && <p className="text-sm text-muted-foreground">Nenhum ano cadastrado.</p>}
      </div></fieldset>
      <Button disabled={!ready} onClick={() => setPreviewOpen(true)}><Eye className="mr-2 h-4 w-4" />Pré-visualizar PDF</Button>
    </section>
    {!org.logo_path && <p className="border-l-2 border-primary pl-3 text-sm text-muted-foreground">Este cliente ainda não possui logotipo cadastrado. O relatório será emitido apenas com o nome da empresa.</p>}
    {query.isPending ? <div className="flex items-center gap-2 py-10 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />Carregando inventário…</div> : query.isError ? <div role="alert" className="space-y-3 border-y py-6"><p className="text-destructive">Não foi possível carregar o inventário deste cliente.</p><Button variant="outline" onClick={() => void query.refetch()}><RefreshCw className="mr-2 h-4 w-4" />Tentar novamente</Button></div> : !years.length ? <p className="py-8 text-muted-foreground">Selecione ao menos um ano.</p> : report && <>
      {!!missingYears.length && <p role="status" className="text-sm text-destructive">Sem dados de emissão em {missingYears.join(", ")}. Selecione somente anos com inventário registrado.</p>}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Resumo do inventário</h3><Badge variant="secondary">{report.sources.length} fontes registradas</Badge></div>
        <div className="overflow-x-auto rounded-md border"><table className="w-full text-sm"><caption className="sr-only">Emissões anuais de {org.name} em tCO₂e</caption><thead className="border-b bg-muted/50"><tr>{["Ano", "Escopo 1", "Escopo 2 localização", "Escopo 2 mercado", "Escopo 3", "Total localização (tCO₂e)", "Total mercado (tCO₂e)", "CO₂ biogênico (t)", "Intensidade localização (tCO₂e/t)", "Intensidade mercado (tCO₂e/t)"].map(label => <th key={label} className="whitespace-nowrap p-3 text-right font-medium first:text-left">{label}</th>)}</tr></thead><tbody>
          {report.companyInfo.inventoryYears.map(year => {
            const hasData = !missingYears.includes(year);
            const total = getTotalEmissions(report.sources, year);
            const marketScope2 = scope2YearTotals(report.sources, year).marketBased;
            const totalMarket = inventoryTotalByScope2Method(report.sources, year, "market");
            const intensity = clientReportIntensity(report.sources, report.production, year);
            const marketIntensity = clientReportIntensity(report.sources, report.production, year, "market");
            const intensityFmt = (value: number | null) => value === null ? "—" : value.toLocaleString("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
            return <tr key={year} className="border-b last:border-0"><th className="p-3 text-left font-medium">{year}</th><td className="p-3 text-right tabular-nums">{hasData ? fmt(getScopeTotal(report.sources, 1, year)) : "—"}</td><td className="p-3 text-right tabular-nums">{hasData ? fmt(getScopeTotal(report.sources, 2, year)) : "—"}</td><td className="p-3 text-right tabular-nums">{!hasData ? "—" : marketScope2 === null ? "Não informado" : fmt(marketScope2)}</td><td className="p-3 text-right tabular-nums">{hasData ? fmt(getScopeTotal(report.sources, 3, year)) : "—"}</td><td className="p-3 text-right font-semibold tabular-nums">{hasData ? fmt(total) : "—"}</td><td className="p-3 text-right font-semibold tabular-nums">{!hasData ? "—" : totalMarket === null ? "Não calculável" : fmt(totalMarket)}</td><td className="p-3 text-right tabular-nums">{hasData ? fmt(getBiomassTotal(report.sources, year)) : "—"}</td><td className="p-3 text-right tabular-nums">{hasData ? intensityFmt(intensity) : "—"}</td><td className="p-3 text-right tabular-nums">{hasData ? intensityFmt(marketIntensity) : "—"}</td></tr>;
          })}
        </tbody></table></div>
      </section>
      <dl className="grid gap-5 border-y py-5 text-sm sm:grid-cols-3"><div><dt className="text-muted-foreground">Responsável</dt><dd className="mt-1 break-words font-medium">{org.responsible_person || "Não informado"}</dd><dd className="break-all text-muted-foreground">{org.responsible_email}</dd></div><div><dt className="text-muted-foreground">Ano base</dt><dd className="mt-1 font-medium">{org.base_year}</dd></div><div><dt className="text-muted-foreground">Certificados registrados</dt><dd className="mt-1 font-medium">{report.certificates.length}</dd></div></dl>
      <PdfPreviewDialog open={previewOpen} onOpenChange={setPreviewOpen} data={report} />
    </>}
  </div>;
}

export default function ClientReports() {
  const navigate = useNavigate();
  const { organizations, currentOrgId } = useOrganization();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const requested = params.get("cliente") ?? currentOrgId;
  const org = organizations.find(item => item.id === requested) ?? (params.has("cliente") ? undefined : organizations[0]);
  const visible = organizations.filter(item => `${item.name} ${item.cnpj}`.toLocaleLowerCase("pt-BR").includes(search.trim().toLocaleLowerCase("pt-BR")));
  return <div className="min-h-screen bg-background">
    <header className="sticky top-0 z-20 border-b bg-card shadow-sm"><div className="container flex flex-wrap items-center justify-between gap-3 py-4"><div className="flex items-center gap-3"><FileText className="h-6 w-6 text-primary" /><h1 className="font-display text-xl font-bold">Relatórios por cliente</h1></div><Button variant="outline" size="sm" onClick={() => navigate("/clientes")}><ArrowLeft className="mr-2 h-4 w-4" />Clientes</Button></div></header>
    <main className="container space-y-7 py-6">
      <div className="grid gap-4 border-b pb-6 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="report-search">Buscar cliente</Label><div className="relative"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input id="report-search" className="pl-9" placeholder="Nome ou CNPJ" value={search} onChange={event => setSearch(event.target.value)} /></div></div><div className="space-y-2"><Label htmlFor="report-client">Cliente</Label><Select value={org?.id ?? ""} onValueChange={id => setParams({ cliente: id })}><SelectTrigger id="report-client"><SelectValue placeholder="Selecione um cliente" /></SelectTrigger><SelectContent>{visible.map(item => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}{!visible.length && <p className="p-3 text-sm text-muted-foreground">Nenhum cliente encontrado.</p>}</SelectContent></Select></div></div>
      {org ? <ReportContent key={org.id} org={org} /> : <div className="border-y py-12 text-center text-muted-foreground">{organizations.length ? "Cliente não disponível para esta conta." : "Nenhum cliente cadastrado."}</div>}
    </main>
  </div>;
}