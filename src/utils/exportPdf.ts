import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  EmissionSource, ReductionAction, ReductionTarget, CompanyInfo,
  getScopeTotal, getTotalEmissions, getBiomassTotal, getVariation,
  getCategoryLabel, SCOPE1_CATEGORIES, SCOPE2_CATEGORIES, SCOPE3_CATEGORIES,
  CONSOLIDATION_LABELS, YEARS, SCOPE_LABELS,
} from "@/data/ghgData";

interface ExportData {
  sources: EmissionSource[];
  actions: ReductionAction[];
  targets: ReductionTarget[];
  companyInfo: CompanyInfo;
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
  doc.setFontSize(13);
  doc.setTextColor(...GREEN);
  doc.setFont("helvetica", "bold");
  doc.text(title, 14, y);
  doc.setDrawColor(...GREEN);
  doc.setLineWidth(0.5);
  doc.line(14, y + 2, 196, y + 2);
  return y + 8;
}

function checkPage(doc: jsPDF, y: number, needed = 30): number {
  if (y + needed > 275) {
    doc.addPage();
    return 20;
  }
  return y;
}

export function exportInventoryPdf(data: ExportData) {
  const { sources, actions, targets, companyInfo } = data;
  const doc = new jsPDF("p", "mm", "a4");
  const pageWidth = 210;

  // ===== COVER PAGE =====
  doc.setFillColor(...GREEN);
  doc.rect(0, 0, pageWidth, 60, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(24);
  doc.setFont("helvetica", "bold");
  doc.text("Inventario de Emissoes de GEE", pageWidth / 2, 28, { align: "center" });
  doc.setFontSize(12);
  doc.setFont("helvetica", "normal");
  doc.text("Programa Brasileiro GHG Protocol / FGV", pageWidth / 2, 38, { align: "center" });
  doc.text("Corporate Standard - Relatorio Auditavel", pageWidth / 2, 46, { align: "center" });

  let y = 75;
  doc.setTextColor(...DARK);
  doc.setFontSize(11);

  const infoRows = [
    ["Organizacao", companyInfo.name || "(nao informado)"],
    ["CNPJ", companyInfo.cnpj || "(nao informado)"],
    ["Setor", companyInfo.sector || "(nao informado)"],
    ["Abordagem de Consolidacao", CONSOLIDATION_LABELS[companyInfo.consolidationApproach]],
    ["Ano-base", String(companyInfo.baseYear)],
    ["Anos do Inventario", (companyInfo.inventoryYears.length ? companyInfo.inventoryYears.join(", ") : YEARS.join(", "))],
    ["Responsavel", companyInfo.responsiblePerson || "(nao informado)"],
    ["E-mail", companyInfo.responsibleEmail || "(nao informado)"],
    ["Data de Emissao", new Date().toLocaleDateString("pt-BR")],
    ["Protocolo de Referencia", "GHG Protocol Corporate Standard (WRI/WBCSD)"],
    ["Ferramenta de Calculo", "Programa Brasileiro GHG Protocol (PBGHGP) - FGV"],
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
  doc.setTextColor(...GREEN);
  doc.setFont("helvetica", "bold");
  doc.text("Resumo Executivo", 14, y);
  y += 10;

  const years = companyInfo.inventoryYears.length ? companyInfo.inventoryYears : [...YEARS];
  const latestYear = years[years.length - 1];
  const prevYear = years.length > 1 ? years[years.length - 2] : latestYear;

  // Summary table
  const summaryHead = [["Escopo", ...years.map(String), "Variacao (%)"]];
  const summaryBody: (string | number)[][] = [];

  for (const scope of [1, 2, 3] as const) {
    const row: (string | number)[] = [`Escopo ${scope}`];
    let lastVal = 0, prevVal = 0;
    years.forEach((yr, i) => {
      const v = getScopeTotal(sources, scope, yr);
      row.push(fmt(v));
      if (i === years.length - 1) lastVal = v;
      if (i === years.length - 2) prevVal = v;
    });
    row.push(prevVal ? `${getVariation(lastVal, prevVal).toFixed(1)}%` : "-");
    summaryBody.push(row);
  }

  // Total row
  const totalRow: (string | number)[] = ["TOTAL"];
  let lastTotal = 0, prevTotalVal = 0;
  years.forEach((yr, i) => {
    const v = getTotalEmissions(sources, yr);
    totalRow.push(fmt(v));
    if (i === years.length - 1) lastTotal = v;
    if (i === years.length - 2) prevTotalVal = v;
  });
  totalRow.push(prevTotalVal ? `${getVariation(lastTotal, prevTotalVal).toFixed(1)}%` : "-");
  summaryBody.push(totalRow);

  // Biomass
  const biomassRow: (string | number)[] = ["CO2 Biogenico"];
  years.forEach(yr => biomassRow.push(fmt(getBiomassTotal(sources, yr))));
  biomassRow.push("-");
  summaryBody.push(biomassRow);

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
      if (data.row.index === summaryBody.length - 2 && data.section === "body") {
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
  doc.setFont("helvetica", "italic");
  doc.text("Valores em tCO2e (toneladas de CO2 equivalente). CO2 biogenico reportado separadamente conforme GHG Protocol.", 14, y);

  // ===== DETAILED INVENTORY PER SCOPE =====
  for (const scope of [1, 2, 3] as const) {
    doc.addPage();
    y = 20;
    y = addHeader(doc, SCOPE_LABELS[scope], y);

    const scopeSources = sources.filter(s => s.scope === scope);
    if (scopeSources.length === 0) {
      doc.setFontSize(9);
      doc.setTextColor(...GRAY);
      doc.text("Nenhuma fonte de emissao cadastrada neste escopo.", 14, y);
      continue;
    }

    const categories = scope === 1 ? SCOPE1_CATEGORIES : scope === 2 ? SCOPE2_CATEGORIES : SCOPE3_CATEGORIES;

    for (const cat of categories) {
      const catSources = scopeSources.filter(s => s.categoryId === cat.id);
      if (catSources.length === 0) continue;

      y = checkPage(doc, y, 25);
      doc.setFontSize(10);
      doc.setTextColor(...SCOPE_COLORS[scope]);
      doc.setFont("helvetica", "bold");
      doc.text(cat.label, 14, y);
      doc.setFontSize(7);
      doc.setTextColor(...GRAY);
      doc.setFont("helvetica", "italic");
      doc.text(cat.description, 14, y + 4);
      y += 9;

      const head = [["Fonte", "Gas", "Unidade", "Fator Emissao", "GWP", "Metodologia", "Biomassa", ...years.map(yr => `${yr}\n(tCO2e)`)]];
      const body = catSources.map(s => [
        s.source,
        s.gas,
        s.inputUnit,
        `${s.emissionFactor} ${s.emissionFactorUnit}`,
        String(s.gwp),
        s.methodology,
        s.isBiomass ? "Sim" : "Nao",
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
    doc.setFont("helvetica", "bold");
    const scopeTotal = getScopeTotal(sources, scope, latestYear);
    doc.text(`Total Escopo ${scope} (${latestYear}): ${fmt(scopeTotal)} tCO2e`, 14, y);
    y += 8;
  }

  // ===== ACTIVITY DATA TABLE =====
  doc.addPage();
  y = 20;
  y = addHeader(doc, "Dados de Atividade (Rastreabilidade)", y);

  doc.setFontSize(7);
  doc.setTextColor(...GRAY);
  doc.setFont("helvetica", "italic");
  doc.text("Esta secao apresenta os dados de atividade utilizados no calculo das emissoes, garantindo rastreabilidade para auditoria.", 14, y);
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
  y = addHeader(doc, "Notas Metodologicas", y);

  const methodNotes = [
    "Este inventario foi elaborado conforme o GHG Protocol Corporate Standard (WRI/WBCSD) e as diretrizes do Programa Brasileiro GHG Protocol (PBGHGP) da FGV.",
    `Abordagem de consolidacao: ${CONSOLIDATION_LABELS[companyInfo.consolidationApproach]}.`,
    "Os potenciais de aquecimento global (GWP) utilizados sao do AR5 (IPCC Fifth Assessment Report, 2014).",
    "Os gases reportados incluem: CO2, CH4, N2O, HFCs, PFCs, SF6 e NF3, conforme Protocolo de Quioto e Emenda de Doha.",
    "Emissoes de CO2 biogenico (biomassa) sao reportadas separadamente, conforme orientacao do GHG Protocol.",
    "Os fatores de emissao utilizados provem de fontes oficiais: IPCC 2006, MCTI, DEFRA, Ecoinvent e publicacoes setoriais.",
    `Ano-base: ${companyInfo.baseYear}. Anos cobertos pelo inventario: ${years.join(", ")}.`,
    "Os calculos seguem a formula: Emissao (tCO2e) = Dado de Atividade x Fator de Emissao x GWP.",
    "Referencia tecnica: Ferramenta de Calculo GHG Protocol - FGV/GVces.",
  ];

  doc.setFontSize(9);
  doc.setTextColor(...DARK);
  doc.setFont("helvetica", "normal");
  methodNotes.forEach((note, i) => {
    y = checkPage(doc, y, 12);
    const lines = doc.splitTextToSize(`${i + 1}. ${note}`, 178);
    doc.text(lines, 14, y);
    y += lines.length * 4.5 + 2;
  });

  // ===== REDUCTION TARGETS =====
  if (targets.length > 0) {
    y = checkPage(doc, y, 40);
    if (y < 30) y = 20;
    doc.addPage();
    y = 20;
    y = addHeader(doc, "Metas de Reducao", y);

    const tgtHead = [["Escopo", "Ano-base", "Ano-meta", "Reducao (%)", "Tipo", "Metrica Intensidade"]];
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
    y = addHeader(doc, "Plano de Acoes de Reducao", y);

    const actionsHead = [["Acao", "Escopo", "Reducao Est. (tCO2e)", "Status", "Prazo", "Responsavel", "Investimento (R$)"]];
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
  y = addHeader(doc, "Declaracao de Verificacao", y);

  doc.setFontSize(9);
  doc.setTextColor(...DARK);
  doc.setFont("helvetica", "normal");

  const declaration = [
    "Declaro que as informacoes contidas neste inventario de emissoes de gases de efeito estufa foram elaboradas em conformidade com os principios e diretrizes do GHG Protocol Corporate Standard (WRI/WBCSD) e do Programa Brasileiro GHG Protocol (PBGHGP) da FGV.",
    "",
    "Os dados de atividade, fatores de emissao e metodologias de calculo utilizados estao devidamente documentados e disponiveis para verificacao independente por organismo de terceira parte.",
    "",
    "Este documento foi gerado eletronicamente e constitui registro auditavel do inventario de emissoes da organizacao.",
    "",
    "",
    `Local e Data: ______________________, ${new Date().toLocaleDateString("pt-BR")}`,
    "",
    "",
    "Assinatura do Responsavel: ________________________________________",
    "",
    `Nome: ${companyInfo.responsiblePerson || "________________________"}`,
    `Cargo: ________________________`,
    `E-mail: ${companyInfo.responsibleEmail || "________________________"}`,
  ];

  declaration.forEach(line => {
    y = checkPage(doc, y, 8);
    const lines = doc.splitTextToSize(line, 178);
    doc.text(lines, 14, y);
    y += lines.length * 4.5 + 1;
  });

  // ===== FOOTER on all pages =====
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(...GRAY);
    doc.setFont("helvetica", "italic");
    doc.text(`Inventario GEE - ${companyInfo.name || "Organizacao"} | GHG Protocol / PBGHGP-FGV | Gerado em ${new Date().toLocaleDateString("pt-BR")}`, 14, 290);
    doc.text(`Pagina ${i} de ${totalPages}`, 196, 290, { align: "right" });
  }

  // Save
  const fileName = `Inventario_GEE_${companyInfo.name?.replace(/\s+/g, "_") || "Organizacao"}_${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(fileName);
}
