import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  EmissionSource, ReductionAction, ReductionTarget,
  getScopeTotal, getTotalEmissions, getVariation, YEARS,
} from "@/data/ghgData";
import {
  TrendingDown, TrendingUp, Minus, Target, Leaf, Zap, Factory,
  CheckCircle2, Clock, AlertTriangle, BarChart3, Award, Shield,
} from "lucide-react";

interface ProductionRecord {
  year: number;
  volume: number;
  unit: string;
}

interface Props {
  sources: EmissionSource[];
  actions: ReductionAction[];
  targets: ReductionTarget[];
  inventoryYears: number[];
  baseYear: number;
  production: ProductionRecord[];
  hasValidCertificate?: boolean;
}

function fmt(n: number) {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

function TrendIcon({ value }: { value: number }) {
  if (value < -1) return <TrendingDown className="h-4 w-4 text-green-600" />;
  if (value > 1) return <TrendingUp className="h-4 w-4 text-red-500" />;
  return <Minus className="h-4 w-4 text-muted-foreground" />;
}

function ScoreRing({ score, label, color }: { score: number; label: string; color: string }) {
  const clamp = Math.min(100, Math.max(0, score));
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-20 w-20">
        <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
          <circle cx="18" cy="18" r="15.9" fill="none" stroke="hsl(var(--muted))" strokeWidth="3" />
          <circle
            cx="18" cy="18" r="15.9" fill="none"
            stroke={color}
            strokeWidth="3"
            strokeDasharray={`${clamp} ${100 - clamp}`}
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-bold">
          {clamp.toFixed(0)}%
        </span>
      </div>
      <span className="text-xs text-muted-foreground text-center leading-tight">{label}</span>
    </div>
  );
}

export default function EcoVadisSummary({ sources, actions, targets, inventoryYears, baseYear, production, hasValidCertificate = false }: Props) {
  const years = inventoryYears.length ? inventoryYears : [...YEARS];
  const latestYear = years[years.length - 1];
  const prevYear = years.length > 1 ? years[years.length - 2] : latestYear;

  const totalLatest = getTotalEmissions(sources, latestYear);
  const totalPrev = getTotalEmissions(sources, prevYear);
  const totalBase = getTotalEmissions(sources, baseYear);
  const variationYoY = totalPrev ? getVariation(totalLatest, totalPrev) : 0;
  const variationBase = totalBase ? getVariation(totalLatest, totalBase) : 0;

  // Production / Intensity
  const prodByYear = Object.fromEntries(production.map(p => [p.year, p.volume]));
  const volLatest = prodByYear[latestYear] || 0;
  const volPrev = prodByYear[prevYear] || 0;
  const intLatest = volLatest > 0 ? totalLatest / volLatest : 0;
  const intPrev = volPrev > 0 ? totalPrev / volPrev : 0;
  const intVariation = intPrev > 0 ? getVariation(intLatest, intPrev) : 0;

  // Actions KPIs
  const totalActions = actions.length;
  const completed = actions.filter(a => a.status === "concluída").length;
  const inProgress = actions.filter(a => a.status === "em andamento").length;
  const planned = actions.filter(a => a.status === "planejada").length;
  const totalEstReduction = actions.reduce((s, a) => s + a.estimatedReduction, 0);
  const achievedReduction = actions.filter(a => a.status === "concluída").reduce((s, a) => s + a.estimatedReduction, 0);
  const totalInvestment = actions.reduce((s, a) => s + a.investmentBRL, 0);

  // Targets progress
  const targetProgress = targets.map(t => {
    const baseEmission = getScopeTotal(sources, t.scope as 1 | 2 | 3, t.baseYear);
    const currentEmission = getScopeTotal(sources, t.scope as 1 | 2 | 3, latestYear);
    const targetEmission = baseEmission * (1 - t.reductionPercent / 100);
    const neededReduction = baseEmission - targetEmission;
    const actualReduction = baseEmission - currentEmission;
    const progress = neededReduction > 0 ? Math.min(100, (actualReduction / neededReduction) * 100) : 0;
    return { ...t, baseEmission, currentEmission, targetEmission, progress };
  });

  // Scoring heuristic for EcoVadis readiness
  const hasScope1 = sources.some(s => s.scope === 1);
  const hasScope2 = sources.some(s => s.scope === 2);
  const hasScope3 = sources.some(s => s.scope === 3);
  const hasTargets = targets.length > 0;
  const hasActions = actions.length > 0;
  const hasIntensity = volLatest > 0;
  const scopeCoverage = [hasScope1, hasScope2, hasScope3].filter(Boolean).length;

  const readinessItems = [
    { label: "Escopo 1 reportado", ok: hasScope1 },
    { label: "Escopo 2 reportado", ok: hasScope2 },
    { label: "Escopo 3 reportado", ok: hasScope3 },
    { label: "Metas de reducao definidas", ok: hasTargets },
    { label: "Plano de acoes cadastrado", ok: hasActions },
    { label: "Indicadores de intensidade", ok: hasIntensity },
    { label: "Acoes concluidas", ok: completed > 0 },
    { label: "Multiplos anos de inventario", ok: years.length >= 2 },
    { label: "Verificacao de terceira parte", ok: hasValidCertificate },
  ];
  const readinessScore = (readinessItems.filter(i => i.ok).length / readinessItems.length) * 100;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
          <Award className="h-5 w-5 text-emerald-600" />
        </div>
        <div>
          <h2 className="text-lg font-display font-bold">Resumo Executivo EcoVadis</h2>
          <p className="text-xs text-muted-foreground">KPIs principais para a avaliacao de sustentabilidade</p>
        </div>
      </div>

      {/* Readiness Score */}
      <Card className="border-emerald-200 dark:border-emerald-800">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Shield className="h-4 w-4 text-emerald-600" />
            Nivel de Prontidao EcoVadis
          </CardTitle>
          <CardDescription>Cobertura dos criterios ambientais avaliados pela plataforma</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-center">
            <ScoreRing
              score={readinessScore}
              label="Prontidao Geral"
              color={readinessScore >= 75 ? "hsl(142,71%,45%)" : readinessScore >= 50 ? "hsl(45,93%,47%)" : "hsl(0,84%,60%)"}
            />
            <div className="flex-1 grid grid-cols-2 gap-2">
              {readinessItems.map((item, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  {item.ok
                    ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    : <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
                  <span className={item.ok ? "text-foreground" : "text-muted-foreground"}>{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KPI Cards Row 1: Emissions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground font-medium">Emissoes Totais ({latestYear})</span>
              <Leaf className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold">{fmt(totalLatest)}</p>
            <p className="text-xs text-muted-foreground">tCO2e</p>
            <div className="flex items-center gap-1 mt-2 text-xs">
              <TrendIcon value={variationYoY} />
              <span className={variationYoY < 0 ? "text-green-600" : variationYoY > 0 ? "text-red-500" : "text-muted-foreground"}>
                {variationYoY > 0 ? "+" : ""}{variationYoY.toFixed(1)}% vs. {prevYear}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground font-medium">Variacao vs. Ano-base ({baseYear})</span>
              <Target className="h-4 w-4 text-blue-600" />
            </div>
            <p className="text-2xl font-bold">{variationBase > 0 ? "+" : ""}{variationBase.toFixed(1)}%</p>
            <p className="text-xs text-muted-foreground">
              {fmt(totalBase)} → {fmt(totalLatest)} tCO2e
            </p>
            <div className="flex items-center gap-1 mt-2 text-xs">
              <TrendIcon value={variationBase} />
              <span className={variationBase < 0 ? "text-green-600" : variationBase > 0 ? "text-red-500" : "text-muted-foreground"}>
                {variationBase < 0 ? "Reducao absoluta" : variationBase > 0 ? "Aumento absoluto" : "Estavel"}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground font-medium">Intensidade ({latestYear})</span>
              <BarChart3 className="h-4 w-4 text-purple-600" />
            </div>
            {volLatest > 0 ? (
              <>
                <p className="text-2xl font-bold">{intLatest.toFixed(4)}</p>
                <p className="text-xs text-muted-foreground">tCO2e / t produzida</p>
                <div className="flex items-center gap-1 mt-2 text-xs">
                  <TrendIcon value={intVariation} />
                  <span className={intVariation < 0 ? "text-green-600" : intVariation > 0 ? "text-red-500" : "text-muted-foreground"}>
                    {intVariation > 0 ? "+" : ""}{intVariation.toFixed(1)}% vs. {prevYear}
                  </span>
                </div>
              </>
            ) : (
              <>
                <p className="text-lg text-muted-foreground">—</p>
                <p className="text-xs text-muted-foreground">Cadastre dados de producao</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground font-medium">Cobertura de Escopos</span>
              <Factory className="h-4 w-4 text-amber-600" />
            </div>
            <p className="text-2xl font-bold">{scopeCoverage}/3</p>
            <p className="text-xs text-muted-foreground">escopos reportados</p>
            <div className="flex gap-1 mt-2">
              {[1, 2, 3].map(s => (
                <Badge
                  key={s}
                  variant={sources.some(src => src.scope === s) ? "default" : "outline"}
                  className="text-[10px] px-1.5 py-0"
                >
                  E{s}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Emissions by scope breakdown */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Emissoes por Escopo ({latestYear})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {([1, 2, 3] as const).map(scope => {
              const val = getScopeTotal(sources, scope, latestYear);
              const pct = totalLatest > 0 ? (val / totalLatest) * 100 : 0;
              const prev = getScopeTotal(sources, scope, prevYear);
              const variation = prev > 0 ? getVariation(val, prev) : 0;
              const colors = { 1: "bg-red-500", 2: "bg-blue-500", 3: "bg-amber-500" };
              return (
                <div key={scope} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium">Escopo {scope}</span>
                    <span className="text-muted-foreground">
                      {fmt(val)} tCO2e ({pct.toFixed(1)}%)
                      <span className={`ml-2 ${variation < 0 ? "text-green-600" : variation > 0 ? "text-red-500" : ""}`}>
                        {variation > 0 ? "+" : ""}{variation.toFixed(1)}%
                      </span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div className={`h-full rounded-full ${colors[scope]}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Targets Progress */}
      {targetProgress.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Target className="h-4 w-4" />
              Progresso das Metas de Reducao
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {targetProgress.map((t, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium">
                      Escopo {t.scope} — Meta {t.reductionPercent}% ({t.type}) ate {t.targetYear}
                    </span>
                    <span className={t.progress >= 100 ? "text-green-600 font-bold" : "text-muted-foreground"}>
                      {t.progress.toFixed(0)}%
                    </span>
                  </div>
                  <Progress value={t.progress} className="h-2" />
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>Base: {fmt(t.baseEmission)} tCO2e ({t.baseYear})</span>
                    <span>Atual: {fmt(t.currentEmission)} tCO2e</span>
                    <span>Meta: {fmt(t.targetEmission)} tCO2e</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Actions Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Zap className="h-4 w-4" />
              Plano de Acoes de Reducao
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="flex items-center justify-center gap-1 mb-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                  <span className="text-lg font-bold">{completed}</span>
                </div>
                <span className="text-[10px] text-muted-foreground">Concluidas</span>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1 mb-1">
                  <Clock className="h-3.5 w-3.5 text-blue-600" />
                  <span className="text-lg font-bold">{inProgress}</span>
                </div>
                <span className="text-[10px] text-muted-foreground">Em Andamento</span>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1 mb-1">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                  <span className="text-lg font-bold">{planned}</span>
                </div>
                <span className="text-[10px] text-muted-foreground">Planejadas</span>
              </div>
            </div>
            {totalActions > 0 && (
              <Progress value={(completed / totalActions) * 100} className="h-2" />
            )}
            <p className="text-xs text-muted-foreground">
              {completed}/{totalActions} acoes concluidas
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingDown className="h-4 w-4" />
              Impacto das Acoes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Reducao Estimada Total</p>
                <p className="text-lg font-bold">{fmt(totalEstReduction)}</p>
                <p className="text-[10px] text-muted-foreground">tCO2e</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Ja Alcancada</p>
                <p className="text-lg font-bold text-green-600">{fmt(achievedReduction)}</p>
                <p className="text-[10px] text-muted-foreground">tCO2e (acoes concluidas)</p>
              </div>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Investimento Total Previsto</p>
              <p className="text-sm font-semibold">R$ {fmt(totalInvestment)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Footer note */}
      <p className="text-xs text-muted-foreground italic">
        Este resumo apresenta os KPIs criticos avaliados pelo EcoVadis nos criterios de Meio Ambiente — Carbono e Clima.
        Exporte o PDF completo para submissao na plataforma EcoVadis, incluindo a Declaracao de Conformidade.
      </p>
    </div>
  );
}
