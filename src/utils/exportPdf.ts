import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  EmissionSource, ReductionAction, ReductionTarget, CompanyInfo,
  getScopeTotal, getTotalEmissions, getBiomassTotal, getVariation,
  getCategoryLabel, SCOPE1_CATEGORIES, SCOPE2_CATEGORIES, SCOPE3_CATEGORIES,
  CONSOLIDATION_LABELS, YEARS, SCOPE_LABELS,
} from "@/data/ghgData";
import { fitInBox, loadOrgLogo } from "@/lib/orgLogo";
import { inventoryTotalByScope2Method, scope2SourceYear, scope2YearTotals } from "@/lib/scope2";

interface ProductionRecord {
  year: number;
  volume: number;
  unit: string;
}

interface CertificateRecord {
  file_name: string;
  certificate_type: string;
  issuing_body: string;
  issue_date: string | null;
  expiry_date: string | null;
}

interface ExportData {
  sources: EmissionSource[];
  actions: ReductionAction[];
  targets: ReductionTarget[];
  companyInfo: CompanyInfo;
  production?: ProductionRecord[];
  certificates?: CertificateRecord[];
}

const GREEN = [22, 101, 52] as const;   // primary brand
const DARK = [30, 30, 30] as const;
const GRAY = [120, 120, 120] as const;
const SCOPE_COLORS: Record<number, [number, number, number]> = {
  1: [220, 38, 38],   // red
  2: [37, 99, 235],   // blue
  3: [234, 179, 8],   // amber
};

function fmt(n: number) {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

function addHeader(doc: jsPDF, title: string, y: number): number {
  doc.setFontSize(14);
  doc.setTextColor(...DARK);
  doc.setFont("times", "bold");
  doc.text(title, 14, y);
  doc.setDrawColor(...DARK);
  doc.setLineWidth(0.4);
  doc.line(14, y + 2, 196, y + 2);
  doc.setLineWidth(0.15);
  doc.line(14, y + 3.2, 196, y + 3.2);
  return y + 9;
}

function checkPage(doc: jsPDF, y: number, needed = 30): number {
  if (y + needed > 275) {
    doc.addPage();
    return 20;
  }
  return y;
}

// ---- Typography helpers (consistent paragraphs / bullets / subheaders) ----
function drawParagraph(
  doc: jsPDF,
  text: string,
  y: number,
  opts: { fontSize?: number; font?: "normal" | "bold" | "italic"; color?: readonly [number, number, number]; lineHeight?: number; indent?: number; width?: number; align?: "left" | "justify" } = {}
): number {
  const { fontSize = 9, font = "normal", color = DARK, lineHeight = 4.8, indent = 14, width = 182 } = opts;
  doc.setFontSize(fontSize);
  doc.setFont("times", font);
  doc.setTextColor(...color);
  const lines = doc.splitTextToSize(text, width);
  y = checkPage(doc, y, lines.length * lineHeight + 2);
  doc.text(lines, indent, y);
  return y + lines.length * lineHeight + 1.5;
}

function drawSubheader(doc: jsPDF, text: string, y: number, color: readonly [number, number, number] = GREEN): number {
  y = checkPage(doc, y, 12);
  doc.setFontSize(10.5);
  doc.setFont("times", "bold");
  doc.setTextColor(...color);
  doc.text(text, 14, y);
  doc.setDrawColor(...color);
  doc.setLineWidth(0.25);
  const w = doc.getTextWidth(text);
  doc.line(14, y + 1.4, 14 + w, y + 1.4);
  return y + 7;
}

function drawBullet(doc: jsPDF, text: string, y: number, opts: { secondary?: string } = {}): number {
  doc.setFontSize(9);
  doc.setFont("times", "normal");
  doc.setTextColor(...DARK);
  const lines = doc.splitTextToSize(text, 174);
  y = checkPage(doc, y, lines.length * 4.6 + (opts.secondary ? 4.5 : 0) + 2);
  doc.setTextColor(...GREEN);
  doc.text("•", 15, y);
  doc.setTextColor(...DARK);
  doc.text(lines, 19, y);
  y += lines.length * 4.6;
  if (opts.secondary) {
    doc.setFontSize(8);
    doc.setFont("times", "italic");
    doc.setTextColor(...GRAY);
    const subLines = doc.splitTextToSize(opts.secondary, 170);
    doc.text(subLines, 19, y);
    y += subLines.length * 4.2;
  }
  return y + 1.5;
}

export async function exportInventoryPdf(data: ExportData, options: { mode?: "save" | "blob" } = {}) {
  const { sources, actions, targets, companyInfo, production = [], certificates = [] } = data;
  const { mode = "save" } = options;
  const doc = new jsPDF("p", "mm", "a4");
  const pageWidth = 210;

  // Preload organization logo (if any)
  const logo = await loadOrgLogo(companyInfo.logoPath);

  // ===== COVER PAGE (Legal Report Style) =====
  // Outer formal border
  doc.setDrawColor(...DARK);
  doc.setLineWidth(0.8);
  doc.rect(12, 12, pageWidth - 24, 273);
  doc.setLineWidth(0.2);
  doc.rect(14, 14, pageWidth - 28, 269);

  // Top institutional band
  doc.setFontSize(9);
  doc.setTextColor(...GRAY);
  doc.setFont("times", "italic");
  doc.text("RELATÓRIO TÉCNICO DE SUSTENTABILIDADE CORPORATIVA", pageWidth / 2, 30, { align: "center" });
  doc.setDrawColor(...GRAY);
  doc.setLineWidth(0.2);
  doc.line(40, 33, pageWidth - 40, 33);

  // Organization logo on cover (if available)
  if (logo) {
    const { w: lw, h: lh } = fitInBox(logo.width, logo.height, 50, 32);
    doc.addImage(logo.dataUrl, "PNG", (pageWidth - lw) / 2, 40 + (32 - lh) / 2, lw, lh, undefined, "FAST");
  }

  // Main title
  doc.setTextColor(...DARK);
  doc.setFontSize(26);
  doc.setFont("times", "bold");
  doc.text("Inventário Corporativo", pageWidth / 2, 75, { align: "center" });
  doc.text("de Emissões de Gases", pageWidth / 2, 88, { align: "center" });
  doc.text("de Efeito Estufa", pageWidth / 2, 101, { align: "center" });

  // Decorative rule
  doc.setDrawColor(...GREEN);
  doc.setLineWidth(0.6);
  doc.line(70, 110, pageWidth - 70, 110);

  // Subtitle / standards
  doc.setFontSize(12);
  doc.setFont("times", "italic");
  doc.setTextColor(...DARK);
  doc.text("Elaborado em conformidade com o", pageWidth / 2, 122, { align: "center" });
  doc.setFont("times", "bold");
  doc.text("GHG Protocol Corporate Standard (WRI / WBCSD)", pageWidth / 2, 130, { align: "center" });
  doc.setFont("times", "italic");
  doc.text("e com o Programa Brasileiro GHG Protocol (PBGHGP / FGV)", pageWidth / 2, 138, { align: "center" });

  // Organization block
  doc.setFontSize(11);
  doc.setFont("times", "normal");
  doc.setTextColor(...GRAY);
  doc.text("Apresentado por:", pageWidth / 2, 165, { align: "center" });
  doc.setFontSize(16);
  doc.setFont("times", "bold");
  doc.setTextColor(...DARK);
  doc.text(companyInfo.name || "(Organização não informada)", pageWidth / 2, 175, { align: "center" });
  if (companyInfo.cnpj) {
    doc.setFontSize(10);
    doc.setFont("times", "normal");
    doc.setTextColor(...GRAY);
    doc.text(`CNPJ: ${companyInfo.cnpj}`, pageWidth / 2, 182, { align: "center" });
  }

  // Period
  const _years = companyInfo.inventoryYears.length ? companyInfo.inventoryYears : [...YEARS];
  doc.setFontSize(11);
  doc.setFont("times", "italic");
  doc.setTextColor(...DARK);
  doc.text(`Período de Referência: ${_years[0]} a ${_years[_years.length - 1]}`, pageWidth / 2, 200, { align: "center" });
  doc.text(`Ano-base: ${companyInfo.baseYear}`, pageWidth / 2, 208, { align: "center" });

  // Footer block on cover
  doc.setDrawColor(...GRAY);
  doc.setLineWidth(0.2);
  doc.line(40, 248, pageWidth - 40, 248);
  doc.setFontSize(9);
  doc.setFont("times", "normal");
  doc.setTextColor(...GRAY);
  doc.text("Documento Técnico – Uso Corporativo e Auditoria Externa", pageWidth / 2, 255, { align: "center" });
  doc.setFont("times", "bold");
  doc.setTextColor(...DARK);
  doc.text(`Emitido em ${new Date().toLocaleDateString("pt-BR")}`, pageWidth / 2, 262, { align: "center" });
  doc.setFont("times", "italic");
  doc.setTextColor(...GRAY);
  doc.setFontSize(8);
  doc.text("Versão 1.0 – Documento gerado eletronicamente", pageWidth / 2, 269, { align: "center" });

  // ===== PAGE 2: ORGANIZATIONAL DETAILS =====
  doc.addPage();
  let y = 22;
  doc.setFontSize(16);
  doc.setTextColor(...DARK);
  doc.setFont("times", "bold");
  doc.text("1. Identificação da Organização", 14, y);
  doc.setDrawColor(...DARK);
  doc.setLineWidth(0.4);
  doc.line(14, y + 2, 196, y + 2);
  y += 12;
  doc.setTextColor(...DARK);
  doc.setFontSize(10);

  const infoRows = [
    ["Organização", companyInfo.name || "(não informado)"],
    ["CNPJ", companyInfo.cnpj || "(não informado)"],
    ["Setor", companyInfo.sector || "(não informado)"],
    ["Abordagem de Consolidação", CONSOLIDATION_LABELS[companyInfo.consolidationApproach]],
    ["Ano-base", String(companyInfo.baseYear)],
    ["Anos do Inventário", (companyInfo.inventoryYears.length ? companyInfo.inventoryYears.join(", ") : YEARS.join(", "))],
    ["Responsável", companyInfo.responsiblePerson || "(não informado)"],
    ["E-mail", companyInfo.responsibleEmail || "(não informado)"],
    ["Data de Emissão", new Date().toLocaleDateString("pt-BR")],
    ["Protocolo de Referência", "GHG Protocol Corporate Standard (WRI/WBCSD)"],
    ["Ferramenta de Cálculo", "Programa Brasileiro GHG Protocol (PBGHGP) – FGV"],
    ["GWP Utilizado", "AR5 (IPCC Fifth Assessment Report)"],
  ];

  autoTable(doc, {
    startY: y,
    body: infoRows,
    theme: "plain",
    styles: { fontSize: 9, cellPadding: 2 },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 55, textColor: GRAY as any },
      1: { cellWidth: 120 },
    },
    margin: { left: 14 },
  });

  // ===== PAGE 2: RESUMO EXECUTIVO =====
  doc.addPage();
  y = 20;
  doc.setFontSize(16);
  doc.setTextColor(...DARK);
  doc.setFont("times", "bold");
  doc.text("2. Resumo Executivo", 14, y);
  doc.setDrawColor(...DARK);
  doc.setLineWidth(0.4);
  doc.line(14, y + 2, 196, y + 2);
  y += 12;

  const years = companyInfo.inventoryYears.length ? companyInfo.inventoryYears : [...YEARS];
  const latestYear = years[years.length - 1];
  const latestScope2 = scope2YearTotals(sources, latestYear);
  const _prevYear = years.length > 1 ? years[years.length - 2] : latestYear;

  // Production data for intensity calculations (needed early for EcoVadis section)
  const productionByYear = Object.fromEntries(production.map(p => [p.year, p.volume]));
  const hasProduction = years.some(yr => productionByYear[yr] && productionByYear[yr] > 0);

  // Summary table: localização e mercado são reportes alternativos, nunca parcelas de um mesmo total.
  const summaryHead = [["Escopo", ...years.map(String), "Variação (%)"]];
  const summaryBody: (string | number)[][] = [];
  const addSummaryRow = (label: string, getter: (year: number) => number | null) => {
    const row: (string | number)[] = [label];
    let lastVal: number | null = null, prevVal: number | null = null;
    years.forEach((year, index) => {
      const value = getter(year);
      row.push(value === null ? "Não informado" : fmt(value));
      if (index === years.length - 1) lastVal = value;
      if (index === years.length - 2) prevVal = value;
    });
    row.push(lastVal !== null && prevVal ? `${getVariation(lastVal, prevVal).toFixed(1)}%` : "-");
    summaryBody.push(row);
  };
  addSummaryRow("Escopo 1", year => getScopeTotal(sources, 1, year));
  addSummaryRow("Escopo 2 - localização", year => getScopeTotal(sources, 2, year));
  addSummaryRow("Escopo 2 - mercado", year => scope2YearTotals(sources, year).marketBased);
  addSummaryRow("Escopo 3", year => getScopeTotal(sources, 3, year));
  addSummaryRow("TOTAL - localização", year => getTotalEmissions(sources, year));
  addSummaryRow("TOTAL - mercado", year => inventoryTotalByScope2Method(sources, year, "market"));
  addSummaryRow("CO2 Biogênico (separado)", year => getBiomassTotal(sources, year));

  autoTable(doc, {
    startY: y,
    head: summaryHead,
    body: summaryBody,
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 2, halign: "center" },
    headStyles: { fillColor: GREEN as any, textColor: [255, 255, 255] },
    columnStyles: { 0: { halign: "left", fontStyle: "bold" } },
    margin: { left: 14, right: 14 },
    didParseCell: (data) => {
      // Bold total row
      if ([summaryBody.length - 3, summaryBody.length - 2].includes(data.row.index) && data.section === "body") {
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.fillColor = [240, 240, 240];
      }
      // Italic biomass
      if (data.row.index === summaryBody.length - 1 && data.section === "body") {
        data.cell.styles.fontStyle = "italic";
        data.cell.styles.textColor = GRAY as any;
      }
    },
  });

  y = (doc as any).lastAutoTable.finalY + 8;
  doc.setFontSize(7);
  doc.setTextColor(...GRAY);
  doc.setFont("times", "italic");
  doc.text("Valores em tCO2e (toneladas de CO2 equivalente). CO2 biogenico reportado separadamente conforme GHG Protocol.", 14, y);

  // ===== REPORTE DUPLO DO ESCOPO 2 =====
  doc.addPage();
  y = 20;
  y = addHeader(doc, "Reporte Duplo do Escopo 2", y);
  y = drawParagraph(doc, "Os métodos por localização e por mercado usam o mesmo consumo de eletricidade e constituem formas alternativas de reporte. Seus resultados nunca são somados. O total por mercado só é apresentado quando todas as fontes com consumo possuem fator de mercado; ausência de dado não equivale a zero nem é substituída pelo fator de localização.", y, { fontSize: 8.5 });
  autoTable(doc, {
    startY: y,
    head: [["Ano", "Escopo 2 localização", "Escopo 2 mercado", "Total localização", "Total mercado", "Cobertura de mercado"]],
    body: years.map(year => {
      const dual = scope2YearTotals(sources, year);
      const totalMarket = inventoryTotalByScope2Method(sources, year, "market");
      return [String(year), `${fmt(dual.locationBased)} tCO2e`, dual.marketBased === null ? "Não informado" : `${fmt(dual.marketBased)} tCO2e`,
        `${fmt(getTotalEmissions(sources, year))} tCO2e`, totalMarket === null ? "Não calculável" : `${fmt(totalMarket)} tCO2e`,
        `${dual.sourcesWithActivity - dual.missingMarketSources}/${dual.sourcesWithActivity} fontes`];
    }),
    theme: "grid", styles: { fontSize: 7, cellPadding: 2, halign: "center", overflow: "linebreak" },
    headStyles: { fillColor: SCOPE_COLORS[2] as any, textColor: [255, 255, 255] }, margin: { left: 14, right: 14 },
  });
  y = (doc as any).lastAutoTable.finalY + 8;
  y = drawSubheader(doc, "Rastreabilidade por fonte e ano", y);
  const scope2Rows = sources.filter(source => source.scope === 2 && !source.isBiomass).flatMap(source => years.filter(year => source.years[year]).map(year => {
    const result = scope2SourceYear(source, year);
    return [source.source, String(year), fmt(result.activityData), String(result.locationEmissionFactor), fmt(result.locationEmission),
      result.marketEmissionFactor === null ? "N/I" : String(result.marketEmissionFactor), result.marketEmission === null ? "Não informado" : fmt(result.marketEmission), result.marketInstrument ?? "Não informado"];
  }));
  autoTable(doc, {
    startY: y,
    head: [["Fonte", "Ano", "MWh", "FE loc.", "Localização (tCO2e)", "FE merc.", "Mercado (tCO2e)", "Instrumento"]],
    body: scope2Rows.length ? scope2Rows : [["Nenhuma fonte de Escopo 2 cadastrada", "", "", "", "", "", "", ""]],
    theme: "striped", styles: { fontSize: 6.5, cellPadding: 1.5, overflow: "linebreak" },
    headStyles: { fillColor: SCOPE_COLORS[2] as any, textColor: [255, 255, 255] }, margin: { left: 14, right: 14 },
  });

  // ===== ECOVADIS COMPLIANCE PAGE =====
  doc.addPage();
  y = 20;
  y = addHeader(doc, "Declaração de Conformidade EcoVadis", y);

  // Lead paragraph
  y = drawParagraph(
    doc,
    "Evidencia de Sustentabilidade para Avaliação EcoVadis",
    y,
    { fontSize: 11, font: "bold", color: GREEN, lineHeight: 5.2 }
  );
  y += 1;
  y = drawParagraph(
    doc,
    "Este documento apresenta o inventário de emissões de Gases de Efeito Estufa (GEE) da organização, elaborado conforme as exigencias da avaliação de sustentabilidade EcoVadis, especificamente para os critérios ambientais relacionados ao carbono e clima.",
    y
  );
  y += 3;

  // Methodology block
  y = drawSubheader(doc, "Metodologia e Padronização", y);
  y = drawBullet(doc, "Protocolo: GHG Protocol Corporate Standard (WRI/WBCSD)", y);
  y = drawBullet(doc, "Programa Nacional: Programa Brasileiro GHG Protocol (PBGHGP) – FGV", y);
  y = drawBullet(doc, "GWP Utilizado: AR5 (IPCC Fifth Assessment Report, 2014)", y);
  y = drawBullet(doc, "Gases Incluidos: CO2, CH4, N2O, HFCs, PFCs, SF6, NF3 (Protocolo de Quioto)", y);
  y = drawBullet(doc, `Abordagem de Consolidação: ${CONSOLIDATION_LABELS[companyInfo.consolidationApproach]}`, y);
  y += 3;

  // Scope coverage block
  y = drawSubheader(doc, "Cobertura Completa dos Escopos", y);
  y = drawBullet(
    doc,
    `Escopo 1 - Emissões Diretas: ${fmt(getScopeTotal(sources, 1, latestYear))} tCO2e`,
    y,
    { secondary: "Combustão estacionária, móvel, emissões fugitivas, processos industriais." }
  );
  y = drawBullet(
    doc,
    `Escopo 2 - localização: ${fmt(latestScope2.locationBased)} tCO2e | mercado: ${latestScope2.marketBased === null ? "não informado" : `${fmt(latestScope2.marketBased)} tCO2e`}`,
    y,
    { secondary: "Reporte duplo sobre o mesmo consumo; os dois métodos não são somados. Mercado exige cobertura completa e evidências contratuais." }
  );
  y = drawBullet(
    doc,
    `Escopo 3 - Outras Indiretas: ${fmt(getScopeTotal(sources, 3, latestYear))} tCO2e`,
    y,
    { secondary: "Cadeia de valor, logística, viagens a serviço, resíduos, etc." }
  );
  y += 2;

  // Highlight box: total reported
  y = checkPage(doc, y, 14);
  doc.setFillColor(240, 248, 240);
  doc.setDrawColor(...GREEN);
  doc.setLineWidth(0.3);
  doc.rect(14, y - 4, 182, 10, "FD");
  doc.setFontSize(10);
  doc.setFont("times", "bold");
  doc.setTextColor(...GREEN);
  doc.text(
    `TOTAL REPORTADO - LOCALIZAÇÃO: ${fmt(getTotalEmissions(sources, latestYear))} tCO2e (${latestYear})`,
    105,
    y + 2,
    { align: "center" }
  );
  y += 12;

  // Intensity indicators
  y = drawSubheader(doc, "Indicadores de Intensidade (Desempenho Real)", y);

  if (hasProduction) {
    const vol = productionByYear[latestYear] || 0;
    if (vol > 0) {
      const totalInt = getTotalEmissions(sources, latestYear) / vol;
      const s1Int = getScopeTotal(sources, 1, latestYear) / vol;
      const s2Int = getScopeTotal(sources, 2, latestYear) / vol;
      const s3Int = getScopeTotal(sources, 3, latestYear) / vol;

      y = drawBullet(doc, `Produção ${latestYear}: ${fmt(vol)} t`, y);
      y = drawBullet(
        doc,
        `Intensidade Total: ${totalInt.toFixed(4)} tCO2e/t produzida`,
        y,
        {
          secondary:
            `Escopo 1: ${s1Int.toFixed(4)}  ·  Escopo 2: ${s2Int.toFixed(4)}  ·  Escopo 3: ${s3Int.toFixed(4)}  (tCO2e/t)`,
        }
      );
      y += 1;
      y = drawParagraph(
        doc,
        "Indicadores de intensidade desacoplam o desempenho ambiental das flutuações de demanda, permitindo identificar ganhos reais de eficiência ainda que as emissões absolutas variem em função do volume produzido.",
        y,
        { font: "italic", color: GRAY, fontSize: 8 }
      );
    }
  } else {
    y = drawParagraph(
      doc,
      "NOTA: Cadastre dados de produção na aba 'Desempenho' para gerar indicadores de intensidade (tCO2e/t) que enriquecem a submissão EcoVadis.",
      y,
      { font: "italic", color: GRAY, fontSize: 8 }
    );
  }
  y += 4;

  // Document validity section
  y = drawSubheader(doc, "Validade do Documento para EcoVadis", y);
  y = drawBullet(doc, "Tipo de Documento Aceito: Inventário de GEE com metodologia transparente", y);
  y = drawBullet(doc, "Validade: 12 meses a partir da data de emissão (recomendado: inventário anual)", y);
  y = drawBullet(doc, "Formato: PDF auditável com todos os calculos e dados de atividade detalhados", y);
  y = drawBullet(doc, "Submissão: Anexar este PDF na seção 'Meio Ambiente' do questionario EcoVadis", y);
  y += 3;

  y = drawSubheader(doc, "Documentos Suportados Incluidos", y);
  [
    "Resumo executivo com emissões totais por escopo e ano",
    "Evolução grafica das emissões (tendências históricas)",
    "Análise de intensidade (desempenho real desacoplado de demanda)",
    "Inventário detalhado por fonte, categoria e gas",
    "Dados de atividade com rastreabilidade completa",
    "Metas de redução e plano de ações (se cadastrados)",
    "Notas metodológicas e declaração de conformidade",
    "Certificados de verificação externa (se disponíveis)",
  ].forEach(item => { y = drawBullet(doc, item, y); });
  y += 3;

  y = drawParagraph(
    doc,
    `Contato do Responsável pelo Inventário: ${companyInfo.responsibleEmail || "(não informado)"}`,
    y,
    { font: "italic", color: GRAY, fontSize: 9 }
  );

  // ===== CERTIFICATES EVIDENCE SECTION =====
  if (certificates.length > 0) {
    y += 8;
    y = checkPage(doc, y, 40);

    doc.setFontSize(10);
    doc.setTextColor(...GREEN);
    doc.setFont("times", "bold");
    doc.text("CERTIFICADOS DE VERIFICAÇÃO EXTERNA", 14, y);
    y += 8;

    const CERT_LABELS: Record<string, string> = {
      iso_14064: "ISO 14064",
      third_party: "Verificação de Terceira Parte",
      carbon_trust: "Carbon Trust",
      sbti: "SBTi Validation",
      other: "Outro",
    };

    const certHead = [["Tipo", "Órgão Emissor", "Emissão", "Validade", "Status"]];
    const today = new Date();
    const certBody = certificates.map(c => {
      const isExpired = c.expiry_date ? new Date(c.expiry_date) < today : false;
      return [
        CERT_LABELS[c.certificate_type] || c.certificate_type,
        c.issuing_body || "-",
        c.issue_date ? new Date(c.issue_date).toLocaleDateString("pt-BR") : "-",
        c.expiry_date ? new Date(c.expiry_date).toLocaleDateString("pt-BR") : "Sem validade",
        isExpired ? "EXPIRADO" : "VALIDO",
      ];
    });

    autoTable(doc, {
      startY: y,
      head: certHead,
      body: certBody,
      theme: "grid",
      styles: { fontSize: 8, cellPadding: 2, halign: "center" },
      headStyles: { fillColor: GREEN as any, textColor: [255, 255, 255] },
      columnStyles: { 0: { halign: "left" }, 1: { halign: "left" } },
      margin: { left: 14, right: 14 },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 4) {
          const val = data.cell.raw as string;
          if (val === "EXPIRADO") {
            data.cell.styles.textColor = [220, 38, 38];
            data.cell.styles.fontStyle = "bold";
          } else {
            data.cell.styles.textColor = [22, 101, 52];
            data.cell.styles.fontStyle = "bold";
          }
        }
      },
    });

    y = (doc as any).lastAutoTable.finalY + 5;
    doc.setFontSize(7);
    doc.setTextColor(...GRAY);
    doc.setFont("times", "italic");
    doc.text("Nota: Certificados de verificação externa fortalecem a credibilidade do inventário perante a avaliação EcoVadis.", 14, y);
  }

  // ===== CHARTS PAGE =====
  doc.addPage();
  y = 20;
  y = addHeader(doc, "Visualização Grafica das Emissões", y);

  // Soft helper to draw a rounded panel as background for charts
  const drawPanel = (x: number, py: number, w: number, h: number, title?: string, subtitle?: string) => {
    doc.setFillColor(250, 250, 248);
    doc.setDrawColor(220, 220, 215);
    doc.setLineWidth(0.2);
    doc.roundedRect(x, py, w, h, 2, 2, "FD");
    if (title) {
      doc.setFontSize(10);
      doc.setFont("times", "bold");
      doc.setTextColor(...DARK);
      doc.text(title, x + 4, py + 6);
    }
    if (subtitle) {
      doc.setFontSize(7.5);
      doc.setFont("times", "italic");
      doc.setTextColor(...GRAY);
      doc.text(subtitle, x + 4, py + 10.5);
    }
  };

  // Lighten a color (mix with white) – used for gradient-like top of bars
  const lighten = (c: readonly [number, number, number], pct: number): [number, number, number] => [
    Math.round(c[0] + (255 - c[0]) * pct),
    Math.round(c[1] + (255 - c[1]) * pct),
    Math.round(c[2] + (255 - c[2]) * pct),
  ];

  // ---------- Chart 1: Stacked bars (full width) ----------
  const panel1X = 14, panel1Y = y + 2, panel1W = 182, panel1H = 92;
  drawPanel(panel1X, panel1Y, panel1W, panel1H, "Emissões por Escopo (tCO2e)", `Evolução consolidada do período ${years[0]} - ${years[years.length - 1]}`);

  const c1Left = panel1X + 22;
  const c1Top = panel1Y + 16;
  const c1W = panel1W - 32;
  const c1H = panel1H - 32;

  const scopeData = years.map(yr => ({
    year: yr,
    s1: getScopeTotal(sources, 1, yr),
    s2: getScopeTotal(sources, 2, yr),
    s3: getScopeTotal(sources, 3, yr),
  }));
  const maxTotal = Math.max(...scopeData.map(d => d.s1 + d.s2 + d.s3), 1);
  const niceMax = Math.ceil(maxTotal / 100) * 100 || maxTotal;

  // Gridlines + Y labels
  doc.setFont("times", "normal");
  for (let i = 0; i <= 4; i++) {
    const tickY = c1Top + (c1H / 4) * i;
    const val = (niceMax / 4) * (4 - i);
    doc.setDrawColor(230, 230, 226);
    doc.setLineWidth(0.15);
    doc.line(c1Left, tickY, c1Left + c1W, tickY);
    doc.setFontSize(6.5);
    doc.setTextColor(...GRAY);
    doc.text(fmt(Math.round(val)), c1Left - 2, tickY + 1.5, { align: "right" });
  }
  // X axis baseline
  doc.setDrawColor(160, 160, 160);
  doc.setLineWidth(0.3);
  doc.line(c1Left, c1Top + c1H, c1Left + c1W, c1Top + c1H);

  // Bars
  const slot = c1W / years.length;
  const barW = Math.min(18, slot * 0.55);
  scopeData.forEach((d, i) => {
    const cx = c1Left + slot * (i + 0.5);
    const bx = cx - barW / 2;
    const total = d.s1 + d.s2 + d.s3;
    const h1 = (d.s1 / niceMax) * c1H;
    const h2 = (d.s2 / niceMax) * c1H;
    const h3 = (d.s3 / niceMax) * c1H;

    // Stack: S1 base (bottom), S2 mid, S3 top
    let baseY = c1Top + c1H;
    [
      { v: d.s1, h: h1, color: SCOPE_COLORS[1] },
      { v: d.s2, h: h2, color: SCOPE_COLORS[2] },
      { v: d.s3, h: h3, color: SCOPE_COLORS[3] },
    ].forEach(seg => {
      if (seg.h <= 0) return;
      // Two-tone gradient effect: base color + lighter top half
      doc.setFillColor(...seg.color);
      doc.rect(bx, baseY - seg.h, barW, seg.h, "F");
      doc.setFillColor(...lighten(seg.color, 0.35));
      doc.rect(bx, baseY - seg.h, barW, seg.h * 0.45, "F");
      baseY -= seg.h;
    });

    // Total label on top in subtle pill
    const topY = c1Top + c1H - h1 - h2 - h3;
    const labelText = fmt(Math.round(total));
    doc.setFontSize(6.5);
    doc.setFont("times", "bold");
    const tw = doc.getTextWidth(labelText) + 2.5;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(210, 210, 205);
    doc.setLineWidth(0.15);
    doc.roundedRect(cx - tw / 2, topY - 5.6, tw, 4.2, 1, 1, "FD");
    doc.setTextColor(...DARK);
    doc.text(labelText, cx, topY - 2.6, { align: "center" });

    // Year label
    doc.setFontSize(7.5);
    doc.setFont("times", "bold");
    doc.setTextColor(...DARK);
    doc.text(String(d.year), cx, c1Top + c1H + 5, { align: "center" });
  });

  // Legend below chart 1
  const legendY1 = panel1Y + panel1H - 6;
  const legendItems1 = [
    { label: "Escopo 1 - Diretas", color: SCOPE_COLORS[1] },
    { label: "Escopo 2 - localização", color: SCOPE_COLORS[2] },
    { label: "Escopo 3 - Indiretas", color: SCOPE_COLORS[3] },
  ];
  let lx = panel1X + 6;
  legendItems1.forEach(item => {
    doc.setFillColor(...item.color);
    doc.roundedRect(lx, legendY1 - 2.5, 4, 3, 0.6, 0.6, "F");
    doc.setFontSize(7);
    doc.setFont("times", "normal");
    doc.setTextColor(...DARK);
    doc.text(item.label, lx + 5.5, legendY1);
    lx += doc.getTextWidth(item.label) + 14;
  });

  y = panel1Y + panel1H + 5;

  // ---------- Chart 2 (left): Donut for latest year ----------
  const panel2X = 14, panel2Y = y, panel2W = 88, panel2H = 78;
  drawPanel(panel2X, panel2Y, panel2W, panel2H, `Distribuição ${latestYear}`, "Participação por escopo");

  const pieCx = panel2X + panel2W / 2;
  const pieCy = panel2Y + panel2H / 2 + 4;
  const pieR = 22;
  const innerR = 12;

  const latestData = [
    { label: "Escopo 1", value: getScopeTotal(sources, 1, latestYear), color: SCOPE_COLORS[1] },
    { label: "Escopo 2 (localização)", value: getScopeTotal(sources, 2, latestYear), color: SCOPE_COLORS[2] },
    { label: "Escopo 3", value: getScopeTotal(sources, 3, latestYear), color: SCOPE_COLORS[3] },
  ].filter(d => d.value > 0);
  const pieTotal = latestData.reduce((s, d) => s + d.value, 0) || 1;

  let startAngle = -Math.PI / 2;
  latestData.forEach(d => {
    const sliceAngle = (d.value / pieTotal) * 2 * Math.PI;
    const steps = Math.max(24, Math.ceil(sliceAngle * 36));
    doc.setFillColor(...d.color);
    doc.setDrawColor(...d.color);
    doc.setLineWidth(0.05);
    for (let s = 0; s < steps; s++) {
      const a1 = startAngle + (sliceAngle * s) / steps;
      const a2 = startAngle + (sliceAngle * (s + 1)) / steps;
      doc.triangle(
        pieCx, pieCy,
        pieCx + Math.cos(a1) * pieR, pieCy + Math.sin(a1) * pieR,
        pieCx + Math.cos(a2) * pieR, pieCy + Math.sin(a2) * pieR,
        "F"
      );
    }
    // Slice label outside
    const midAngle = startAngle + sliceAngle / 2;
    const lxp = pieCx + Math.cos(midAngle) * (pieR + 6);
    const lyp = pieCy + Math.sin(midAngle) * (pieR + 6);
    doc.setFontSize(6.5);
    doc.setFont("times", "bold");
    doc.setTextColor(...d.color);
    doc.text(`${((d.value / pieTotal) * 100).toFixed(0)}%`, lxp, lyp, { align: "center" });
    startAngle += sliceAngle;
  });

  // Donut hole
  doc.setFillColor(250, 250, 248);
  doc.circle(pieCx, pieCy, innerR, "F");

  // Center total
  doc.setFontSize(6.5);
  doc.setFont("times", "italic");
  doc.setTextColor(...GRAY);
  doc.text("Total", pieCx, pieCy - 2, { align: "center" });
  doc.setFontSize(8.5);
  doc.setFont("times", "bold");
  doc.setTextColor(...DARK);
  doc.text(fmt(Math.round(pieTotal)), pieCx, pieCy + 2.2, { align: "center" });
  doc.setFontSize(5.5);
  doc.setFont("times", "normal");
  doc.setTextColor(...GRAY);
  doc.text("tCO2e", pieCx, pieCy + 5.5, { align: "center" });

  // ---------- Chart 3 (right): Line chart trend ----------
  const panel3X = 108, panel3Y = y, panel3W = 88, panel3H = 78;
  drawPanel(panel3X, panel3Y, panel3W, panel3H, "Tendência por Escopo", "Evolução anual (tCO2e)");

  const c3Left = panel3X + 14;
  const c3Top = panel3Y + 16;
  const c3W = panel3W - 20;
  const c3H = panel3H - 30;

  const maxScope = Math.max(
    ...years.flatMap(yr => [1, 2, 3].map(s => getScopeTotal(sources, s as 1 | 2 | 3, yr))),
    1
  );
  const niceMaxLine = Math.ceil(maxScope / 100) * 100 || maxScope;

  // Grid + Y labels
  for (let i = 0; i <= 4; i++) {
    const tickY = c3Top + (c3H / 4) * i;
    const val = (niceMaxLine / 4) * (4 - i);
    doc.setDrawColor(232, 232, 228);
    doc.setLineWidth(0.15);
    doc.line(c3Left, tickY, c3Left + c3W, tickY);
    doc.setFontSize(5.5);
    doc.setTextColor(...GRAY);
    doc.text(fmt(Math.round(val)), c3Left - 1.5, tickY + 1.2, { align: "right" });
  }
  doc.setDrawColor(160, 160, 160);
  doc.setLineWidth(0.3);
  doc.line(c3Left, c3Top + c3H, c3Left + c3W, c3Top + c3H);

  // Lines per scope
  for (const scope of [1, 2, 3] as const) {
    doc.setDrawColor(...SCOPE_COLORS[scope]);
    doc.setLineWidth(0.9);
    const pts = years.map((yr, i) => {
      const v = getScopeTotal(sources, scope, yr);
      const px = c3Left + (i * (c3W)) / Math.max(years.length - 1, 1);
      const py = c3Top + c3H - (v / niceMaxLine) * c3H;
      return { x: px, y: py };
    });
    for (let i = 1; i < pts.length; i++) {
      doc.line(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
    }
    // White-ringed dots
    pts.forEach(p => {
      doc.setFillColor(255, 255, 255);
      doc.circle(p.x, p.y, 1.6, "F");
      doc.setFillColor(...SCOPE_COLORS[scope]);
      doc.circle(p.x, p.y, 1.1, "F");
    });
  }

  // X labels
  years.forEach((yr, i) => {
    const px = c3Left + (i * c3W) / Math.max(years.length - 1, 1);
    doc.setFontSize(6.5);
    doc.setFont("times", "bold");
    doc.setTextColor(...DARK);
    doc.text(String(yr), px, c3Top + c3H + 4.5, { align: "center" });
  });

  // Mini legend inside chart 3 (top-right of panel)
  const miniLegendY = panel3Y + panel3H - 5;
  let mlx = panel3X + 4;
  ["1", "2", "3"].forEach(s => {
    const col = SCOPE_COLORS[Number(s) as 1 | 2 | 3];
    doc.setDrawColor(...col);
    doc.setLineWidth(0.8);
    doc.line(mlx, miniLegendY - 1, mlx + 5, miniLegendY - 1);
    doc.setFillColor(...col);
    doc.circle(mlx + 2.5, miniLegendY - 1, 0.9, "F");
    doc.setFontSize(6.5);
    doc.setFont("times", "normal");
    doc.setTextColor(...DARK);
    doc.text(`E${s}`, mlx + 7, miniLegendY);
    mlx += 18;
  });

  y = panel3Y + panel3H + 4;

  // Caption note
  doc.setFontSize(7);
  doc.setFont("times", "italic");
  doc.setTextColor(...GRAY);
  doc.text(
    "Graficos elaborados a partir dos dados consolidados do inventário. CO2 biogenico reportado separadamente.",
    14,
    y + 3
  );

  // ===== INTENSITY ANALYSIS PAGE =====

  if (hasProduction) {
    doc.addPage();
    y = 20;
    y = addHeader(doc, "Análise de Intensidade (tCO2e / t produzida)", y);

    doc.setFontSize(8);
    doc.setTextColor(...GRAY);
    doc.setFont("times", "italic");
    doc.text("Indicadores de intensidade permitem avaliar o desempenho real de emissões, desacoplando-o das variações de demanda e produção.", 14, y);
    y += 6;

    // Intensity table
    const intHead = [["Indicador", ...years.map(String), "Variação (%)"]];
    const intBody: (string | number)[][] = [];

    // Production row
    const prodRow: (string | number)[] = ["Produção (t)"];
    years.forEach(yr => prodRow.push(fmt(productionByYear[yr] || 0)));
    prodRow.push("-");
    intBody.push(prodRow);

    // Intensity rows per scope + total
    const intItems = [
      { label: "Total - localização", getter: (yr: number): number | null => getTotalEmissions(sources, yr) },
      { label: "Total - mercado", getter: (yr: number): number | null => inventoryTotalByScope2Method(sources, yr, "market") },
      { label: "Escopo 1", getter: (yr: number): number | null => getScopeTotal(sources, 1, yr) },
      { label: "Escopo 2 - localização", getter: (yr: number): number | null => getScopeTotal(sources, 2, yr) },
      { label: "Escopo 2 - mercado", getter: (yr: number): number | null => scope2YearTotals(sources, yr).marketBased },
      { label: "Escopo 3", getter: (yr: number): number | null => getScopeTotal(sources, 3, yr) },
    ];

    intItems.forEach(item => {
      const row: (string | number)[] = [`Intensidade ${item.label}`];
      let lastVal: number | null = null;
      let prevVal: number | null = null;
      years.forEach((yr, i) => {
        const vol = productionByYear[yr] || 0;
        const emission = item.getter(yr);
        const intensity = vol > 0 && emission !== null ? emission / vol : null;
        row.push(intensity !== null ? intensity.toLocaleString("pt-BR", { maximumFractionDigits: 4 }) : "-");
        if (i === years.length - 1) lastVal = intensity;
        if (i === years.length - 2) prevVal = intensity;
      });
      if (lastVal !== null && prevVal !== null && prevVal > 0) {
        const variation = ((lastVal - prevVal) / prevVal) * 100;
        row.push(`${variation > 0 ? "+" : ""}${variation.toFixed(1)}%`);
      } else {
        row.push("-");
      }
      intBody.push(row);
    });

    autoTable(doc, {
      startY: y,
      head: intHead,
      body: intBody,
      theme: "grid",
      styles: { fontSize: 8, cellPadding: 2, halign: "center" },
      headStyles: { fillColor: GREEN as any, textColor: [255, 255, 255] },
      columnStyles: { 0: { halign: "left", fontStyle: "bold" } },
      margin: { left: 14, right: 14 },
      didParseCell: (data) => {
        if (data.row.index === 0 && data.section === "body") {
          data.cell.styles.fillColor = [240, 240, 240];
          data.cell.styles.fontStyle = "italic";
        }
      },
    });

    y = (doc as any).lastAutoTable.finalY + 8;

    // Intensity line chart in PDF
    const intChartY = y + 5;
    const intChartH = 60;
    const intChartW = 160;
    const intChartX = 25;

    y = addHeader(doc, "Tendência de Intensidade por Escopo", y);

    const intValues = years.map(yr => {
      const vol = productionByYear[yr] || 0;
      return {
        year: yr,
        total: vol > 0 ? getTotalEmissions(sources, yr) / vol : 0,
        s1: vol > 0 ? getScopeTotal(sources, 1, yr) / vol : 0,
        s2: vol > 0 ? getScopeTotal(sources, 2, yr) / vol : 0,
        s3: vol > 0 ? getScopeTotal(sources, 3, yr) / vol : 0,
      };
    });
    const maxInt = Math.max(...intValues.flatMap(d => [d.total, d.s1, d.s2, d.s3]), 0.001);

    // Axes
    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.3);
    doc.line(intChartX, intChartY, intChartX, intChartY + intChartH);
    doc.line(intChartX, intChartY + intChartH, intChartX + intChartW, intChartY + intChartH);

    // Y labels
    for (let i = 0; i <= 4; i++) {
      const val = (maxInt / 4) * (4 - i);
      const tickY = intChartY + (intChartH / 4) * i;
      doc.setFontSize(6);
      doc.setTextColor(...GRAY);
      doc.text(val.toFixed(4), intChartX - 2, tickY + 1, { align: "right" });
      doc.setDrawColor(235, 235, 235);
      doc.line(intChartX, tickY, intChartX + intChartW, tickY);
    }

    // Draw lines: Total (green), S1 (red), S2 (blue), S3 (amber)
    const intLines: { key: "total" | "s1" | "s2" | "s3"; color: readonly [number, number, number] }[] = [
      { key: "total", color: GREEN },
      { key: "s1", color: SCOPE_COLORS[1] },
      { key: "s2", color: SCOPE_COLORS[2] },
      { key: "s3", color: SCOPE_COLORS[3] },
    ];

    intLines.forEach(({ key, color }) => {
      doc.setDrawColor(...color);
      doc.setLineWidth(key === "total" ? 1.2 : 0.7);
      const pts = intValues.map((d, i) => ({
        x: intChartX + 8 + i * ((intChartW - 16) / (years.length - 1 || 1)),
        y: intChartY + intChartH - (d[key] / maxInt) * intChartH,
        v: d[key],
      }));
      for (let i = 1; i < pts.length; i++) {
        doc.line(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
      }
      doc.setFillColor(...color);
      pts.forEach(p => {
        doc.circle(p.x, p.y, 1, "F");
        doc.setFontSize(5);
        doc.setTextColor(...color);
        doc.text(p.v.toFixed(4), p.x, p.y - 2.5, { align: "center" });
      });
    });

    // X labels
    years.forEach((yr, i) => {
      const px = intChartX + 8 + i * ((intChartW - 16) / (years.length - 1 || 1));
      doc.setFontSize(7);
      doc.setTextColor(...DARK);
      doc.text(String(yr), px, intChartY + intChartH + 5, { align: "center" });
    });

    // Legend
    const intLegendY = intChartY + intChartH + 12;
    const intLegendItems: { label: string; color: readonly [number, number, number] }[] = [
      { label: "Total", color: GREEN },
      { label: "Escopo 1", color: SCOPE_COLORS[1] },
      { label: "Escopo 2 (localização)", color: SCOPE_COLORS[2] },
      { label: "Escopo 3", color: SCOPE_COLORS[3] },
    ];
    intLegendItems.forEach((item, i) => {
      const lx = 25 + i * 42;
      doc.setFillColor(...item.color);
      doc.rect(lx, intLegendY - 2, 4, 2.5, "F");
      doc.setFontSize(6.5);
      doc.setTextColor(...DARK);
      doc.setFont("times", "normal");
      doc.text(item.label, lx + 6, intLegendY);
    });

    y = intLegendY + 10;

    // Explanatory note
    y = checkPage(doc, y, 15);
    doc.setFontSize(7);
    doc.setTextColor(...GRAY);
    doc.setFont("times", "italic");
    const note = "NOTA: A intensidade de emissões (tCO2e/t produzida) permite avaliar o desempenho ambiental de forma independente das flutuações de demanda. A queda do indicador evidencia ganho real de eficiência — inclusive quando as emissões absolutas crescem em função do aumento de produção.";
    const noteLines = doc.splitTextToSize(note, 178);
    doc.text(noteLines, 14, y);
  }

  // ===== DETAILED INVENTORY PER SCOPE =====
  for (const scope of [1, 2, 3] as const) {
    doc.addPage();
    y = 20;
    y = addHeader(doc, SCOPE_LABELS[scope], y);

    const scopeSources = sources.filter(s => s.scope === scope);
    if (scopeSources.length === 0) {
      doc.setFontSize(9);
      doc.setTextColor(...GRAY);
      doc.text("Nenhuma fonte de emissão cadastrada neste escopo.", 14, y);
      continue;
    }

    const categories = scope === 1 ? SCOPE1_CATEGORIES : scope === 2 ? SCOPE2_CATEGORIES : SCOPE3_CATEGORIES;

    for (const cat of categories) {
      const catSources = scopeSources.filter(s => s.categoryId === cat.id);
      if (catSources.length === 0) continue;

      y = checkPage(doc, y, 25);
      doc.setFontSize(10);
      doc.setTextColor(...SCOPE_COLORS[scope]);
      doc.setFont("times", "bold");
      doc.text(cat.label, 14, y);
      doc.setFontSize(7);
      doc.setTextColor(...GRAY);
      doc.setFont("times", "italic");
      doc.text(cat.description, 14, y + 4);
      y += 9;

      const head = [["Fonte", "Gás", "Unidade", "Fator Emissão", "GWP", "Metodologia", "Biomassa", ...years.map(yr => `${yr}\n(tCO2e)`)]];
      const body = catSources.map(s => [
        s.source,
        s.gas,
        s.inputUnit,
        `${s.emissionFactor} ${s.emissionFactorUnit}`,
        String(s.gwp),
        s.methodology,
        s.isBiomass ? "Sim" : "Não",
        ...years.map(yr => fmt(s.years[yr]?.emission || 0)),
      ]);

      // Category subtotal
      const subtotalRow = ["SUBTOTAL", "", "", "", "", "", "", ...years.map(yr =>
        fmt(catSources.reduce((sum, s) => sum + (s.years[yr]?.emission || 0), 0))
      )];
      body.push(subtotalRow);

      autoTable(doc, {
        startY: y,
        head,
        body,
        theme: "striped",
        styles: { fontSize: 6.5, cellPadding: 1.5, overflow: "linebreak" },
        headStyles: { fillColor: SCOPE_COLORS[scope] as any, textColor: [255, 255, 255], fontSize: 6.5 },
        margin: { left: 14, right: 14 },
        didParseCell: (data) => {
          if (data.row.index === body.length - 1 && data.section === "body") {
            data.cell.styles.fontStyle = "bold";
            data.cell.styles.fillColor = [230, 230, 230];
          }
        },
      });
      y = (doc as any).lastAutoTable.finalY + 6;
    }

    // Scope total
    y = checkPage(doc, y, 15);
    doc.setFontSize(10);
    doc.setTextColor(...DARK);
    doc.setFont("times", "bold");
    const scopeTotal = getScopeTotal(sources, scope, latestYear);
    doc.text(scope === 2
      ? `Total Escopo 2 (${latestYear}) - localização: ${fmt(scopeTotal)} tCO2e | mercado: ${latestScope2.marketBased === null ? "não informado" : `${fmt(latestScope2.marketBased)} tCO2e`}`
      : `Total Escopo ${scope} (${latestYear}): ${fmt(scopeTotal)} tCO2e`, 14, y);
    y += 8;
  }

  // ===== ACTIVITY DATA TABLE =====
  doc.addPage();
  y = 20;
  y = addHeader(doc, "Dados de Atividade (Rastreabilidade)", y);

  doc.setFontSize(7);
  doc.setTextColor(...GRAY);
  doc.setFont("times", "italic");
  doc.text("Esta seção apresenta os dados de atividade utilizados no cálculo das emissões, garantindo rastreabilidade para auditoria.", 14, y);
  y += 6;

  const actHead = [["Escopo", "Categoria", "Fonte", "Unidade", ...years.map(yr => `${yr}\n(Dado Ativ.)`), ...years.map(yr => `${yr}\n(tCO2e)`)]];
  const actBody = sources.map(s => [
    `E${s.scope}`,
    getCategoryLabel(s.scope as 1 | 2 | 3, s.categoryId),
    s.source,
    s.inputUnit,
    ...years.map(yr => fmt(s.years[yr]?.activityData || 0)),
    ...years.map(yr => fmt(s.years[yr]?.emission || 0)),
  ]);

  autoTable(doc, {
    startY: y,
    head: actHead,
    body: actBody,
    theme: "grid",
    styles: { fontSize: 6, cellPadding: 1.5, overflow: "linebreak" },
    headStyles: { fillColor: GREEN as any, textColor: [255, 255, 255], fontSize: 6 },
    margin: { left: 14, right: 14 },
  });

  // ===== METHODOLOGY =====
  doc.addPage();
  y = 20;
  y = addHeader(doc, "Notas Metodológicas", y);

  const methodNotes = [
    "Este inventário foi elaborado conforme o GHG Protocol Corporate Standard (WRI/WBCSD) e as diretrizes do Programa Brasileiro GHG Protocol (PBGHGP) da FGV.",
    `Abordagem de consolidação: ${CONSOLIDATION_LABELS[companyInfo.consolidationApproach]}.`,
    "Os potenciais de aquecimento global (GWP) utilizados sao do AR5 (IPCC Fifth Assessment Report, 2014).",
    "Os gases reportados incluem: CO2, CH4, N2O, HFCs, PFCs, SF6 e NF3, conforme Protocolo de Quioto e Emenda de Doha.",
    "Emissões de CO2 biogenico (biomassa) sao reportadas separadamente, conforme orientacao do GHG Protocol.",
    "Escopo 2 apresenta reporte duplo: localização pelo fator médio da rede/SIN ou fator documentado e mercado por fatores de fornecedores, contratos ou certificados. Os resultados não são somados; ausência de fator de mercado não é tratada como zero.",
    "Os fatores de emissão utilizados provem de fontes oficiais: IPCC 2006, MCTI, DEFRA, Ecoinvent e publicacoes setoriais.",
    `Ano-base: ${companyInfo.baseYear}. Anos cobertos pelo inventário: ${years.join(", ")}.`,
    "Os calculos seguem a formula: Emissão (tCO2e) = Dado de Atividade x Fator de Emissão x GWP.",
    "Referência técnica: Ferramenta de Cálculo GHG Protocol - FGV/GVces.",
  ];

  doc.setFontSize(9);
  doc.setTextColor(...DARK);
  doc.setFont("times", "normal");
  methodNotes.forEach((note, i) => {
    const numPrefix = `${i + 1}.`;
    doc.setFontSize(9);
    doc.setFont("times", "bold");
    doc.setTextColor(...GREEN);
    const lines = doc.splitTextToSize(note, 172);
    y = checkPage(doc, y, lines.length * 4.6 + 3);
    doc.text(numPrefix, 14, y);
    doc.setFont("times", "normal");
    doc.setTextColor(...DARK);
    doc.text(lines, 21, y);
    y += lines.length * 4.6 + 2.5;
  });

  // ===== REDUCTION TARGETS =====
  if (targets.length > 0) {
    y = checkPage(doc, y, 40);
    if (y < 30) y = 20;
    doc.addPage();
    y = 20;
    y = addHeader(doc, "Metas de Redução", y);

    const tgtHead = [["Escopo", "Ano-base", "Ano-meta", "Redução (%)", "Tipo", "Métrica Intensidade"]];
    const tgtBody = targets.map(t => [
      `Escopo ${t.scope}`,
      String(t.baseYear),
      String(t.targetYear),
      `${t.reductionPercent}%`,
      t.type === "absoluta" ? "Absoluta" : "Intensidade",
      t.intensityMetric || "-",
    ]);

    autoTable(doc, {
      startY: y,
      head: tgtHead,
      body: tgtBody,
      theme: "grid",
      styles: { fontSize: 8, cellPadding: 2, halign: "center" },
      headStyles: { fillColor: GREEN as any, textColor: [255, 255, 255] },
      margin: { left: 14, right: 14 },
    });
    y = (doc as any).lastAutoTable.finalY + 8;
  }

  // ===== REDUCTION ACTIONS =====
  if (actions.length > 0) {
    y = checkPage(doc, y, 40);
    if (y > 240) { doc.addPage(); y = 20; }
    y = addHeader(doc, "Plano de Ações de Redução", y);

    const actionsHead = [["Ação", "Escopo", "Redução Est. (tCO2e)", "Status", "Prazo", "Responsável", "Investimento (R$)"]];
    const actionsBody = actions.map(a => [
      a.title,
      `E${a.scope}`,
      fmt(a.estimatedReduction),
      a.status.charAt(0).toUpperCase() + a.status.slice(1),
      a.deadline ? new Date(a.deadline).toLocaleDateString("pt-BR") : "-",
      a.responsible || "-",
      a.investmentBRL ? `R$ ${fmt(a.investmentBRL)}` : "-",
    ]);

    autoTable(doc, {
      startY: y,
      head: actionsHead,
      body: actionsBody,
      theme: "grid",
      styles: { fontSize: 7, cellPadding: 2, overflow: "linebreak" },
      headStyles: { fillColor: GREEN as any, textColor: [255, 255, 255] },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: 45 } },
    });
    y = (doc as any).lastAutoTable.finalY + 8;
  }

  // ===== DECLARATION =====
  doc.addPage();
  y = 20;
  y = addHeader(doc, "Declaração de Verificação", y);

  // Body paragraphs
  const declarationParas = [
    "Declaro que as informacoes contidas neste inventário de emissões de gases de efeito estufa foram elaboradas em conformidade com os principios e diretrizes do GHG Protocol Corporate Standard (WRI/WBCSD) e do Programa Brasileiro GHG Protocol (PBGHGP) da FGV.",
    "Os dados de atividade, fatores de emissão e metodologias de cálculo utilizados estao devidamente documentados e disponíveis para verificação independente por organismo de terceira parte.",
    "Este documento foi gerado eletronicamente e constitui registro auditável do inventário de emissões da organização.",
  ];
  declarationParas.forEach(p => {
    y = drawParagraph(doc, p, y, { lineHeight: 5 });
    y += 2;
  });

  y += 8;
  y = drawParagraph(
    doc,
    `Local e Data: ______________________________, ${new Date().toLocaleDateString("pt-BR")}`,
    y,
    { lineHeight: 5.2 }
  );
  y += 14;

  // Signature line
  doc.setDrawColor(...DARK);
  doc.setLineWidth(0.4);
  doc.line(14, y, 120, y);
  y += 4;
  doc.setFontSize(8);
  doc.setFont("times", "italic");
  doc.setTextColor(...GRAY);
  doc.text("Assinatura do Responsável", 14, y);
  y += 8;

  // Signatory details block
  doc.setFontSize(9);
  doc.setFont("times", "normal");
  doc.setTextColor(...DARK);
  const sigRows: [string, string][] = [
    ["Nome:", companyInfo.responsiblePerson || "________________________________"],
    ["Cargo:", "________________________________"],
    ["E-mail:", companyInfo.responsibleEmail || "________________________________"],
  ];
  sigRows.forEach(([label, value]) => {
    doc.setFont("times", "bold");
    doc.setTextColor(...GRAY);
    doc.text(label, 14, y);
    doc.setFont("times", "normal");
    doc.setTextColor(...DARK);
    doc.text(value, 32, y);
    y += 6;
  });

  // ===== FOOTER on all pages (legal report style) =====
  const totalPages = doc.getNumberOfPages();
  const issuedDate = new Date().toLocaleDateString("pt-BR");
  const orgName = companyInfo.name || "Organização";
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    if (i === 1) {
      doc.setFontSize(8);
      doc.setFont("times", "italic");
      doc.setTextColor(...GRAY);
      doc.text(`Documento emitido em ${issuedDate}`, pageWidth / 2, 278, { align: "center" });
      continue;
    }

    // Discreet logo on top-left of every internal page
    if (logo) {
      const { w: lw, h: lh } = fitInBox(logo.width, logo.height, 18, 10.6);
      doc.addImage(logo.dataUrl, "PNG", 12, 4 + (10.6 - lh) / 2, lw, lh, undefined, "FAST");
    }

    // Two-line footer to avoid overlap and truncation
    doc.setDrawColor(...GRAY);
    doc.setLineWidth(0.2);
    doc.line(14, 282, pageWidth - 14, 282);

    // Line 1: organization (left, truncated if needed) + page number (right)
    doc.setFontSize(7.5);
    doc.setTextColor(...DARK);
    doc.setFont("times", "bold");
    let leftLabel = orgName;
    const maxLeftWidth = 110;
    while (doc.getTextWidth(leftLabel) > maxLeftWidth && leftLabel.length > 4) {
      leftLabel = leftLabel.slice(0, -2);
    }
    if (leftLabel !== orgName) leftLabel = leftLabel.trimEnd() + "…";
    doc.text(leftLabel, 14, 287);

    doc.setFont("times", "normal");
    doc.setTextColor(...GRAY);
    doc.text(`Página ${i} / ${totalPages}`, pageWidth - 14, 287, { align: "right" });

    // Line 2: standard reference (centered)
    doc.setFontSize(7);
    doc.setFont("times", "italic");
    doc.setTextColor(...GRAY);
    doc.text(
      `Inventário Corporativo de GEE  ·  GHG Protocol Corporate Standard  ·  PBGHGP / FGV  ·  Emitido em ${issuedDate}`,
      pageWidth / 2,
      292,
      { align: "center" }
    );
  }

  const fileName = `Inventário_GEE_${companyInfo.name?.replace(/\s+/g, "_") || "Organização"}_${new Date().toISOString().slice(0, 10)}.pdf`;
  if (mode === "blob") {
    const blob = doc.output("blob");
    return { blob, url: URL.createObjectURL(blob), fileName };
  }
  doc.save(fileName);
  return { fileName };
}
