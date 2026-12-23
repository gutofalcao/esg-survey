import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  EmissionSource, ReductionAction, ReductionTarget,
  getScopeTotal, getTotalEmissions, YEARS,
} from "@/data/ghgData";
import { TargetProgressList } from "@/components/ReductionTargets";
import { hasScopeData, hasYearData, latestYearWithData } from "@/lib/inventoryYears";
import { percentChange } from "@/lib/periodMath";
import { productionTonnes, type ProductionLike } from "@/lib/targetProgress";
import {
  TrendingDown, TrendingUp, Minus, Target, Leaf, Zap, Factory,
  CheckCircle2, Clock, AlertTriangle, BarChart3, Award, Shield,
} from "lucide-react";

type ProductionRecord = ProductionLike;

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

const signed = (value: number) => `${value > 0 ? "+" : ""}${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}`;
const trendColor = (value: number) => value < 0 ? "text-green-600" : value > 0 ? "text-red-500" : "text-muted-foreground";

function Variation({ value, reference }: { value: number | null; reference: number | null }) {
  if (value === null || reference === null) return <span className="text-muted-foreground">Sem ano anterior comparável</span>;
  return <><TrendIcon value={value} /><span className={trendColor(value)}>{signed(value)}% vs. {reference}</span></>;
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
  const years = (inventoryYears.length ? [...inventoryYears] : [...YEARS]).sort((a, b) => a - b);
  const filledYears = years.filter(year => hasYearData(sources, year));
  const latestYear = latestYearWithData(sources, years) ?? years[years.length - 1];
  const prevYear = filledYears.filter(year => year < latestYear).pop() ?? null;

  const totalLatest = getTotalEmissions(sources, latestYear);
  const totalBase = getTotalEmissions(sources, baseYear);
  const variationYoY = prevYear === null ? null : percentChange(totalLatest, getTotalEmissions(sources, prevYear));
  const variationBase = hasYearData(sources, baseYear) && latestYear !== baseYear ? percentChange(totalLatest, totalBase) : null;

  // Produção e intensidade
  const intensityOf = (year: number) => { const volume = productionTonnes(production, year); return volume === null ? null : getTotalEmissions(sources, year) / volume; };
  const intLatest = intensityOf(latestYear);
  const intPrev = prevYear === null ? null : intensityOf(prevYear);
  const intVariation = intLatest === null || intPrev === null ? null : percentChange(intLatest, intPrev);

  // Actions KPIs
  const totalActions = actions.length;
  const completed = actions.filter(a => a.status === "concluída").length;
  const inProgress = actions.filter(a => a.status === "em andamento").length;
  const planned = actions.filter(a => a.status === "planejada").length;
  const totalEstReduction = actions.reduce((s, a) => s + a.estimatedReduction, 0);
  const achievedReduction = actions.filter(a => a.status === "concluída").reduce((s, a) => s + a.estimatedReduction, 0);
  const totalInvestment = actions.reduce((s, a) => s + a.investmentBRL, 0);

  // Lista de conferência própria do aplicativo: não reproduz a pontuação da EcoVadis.
  const hasScope1 = getScopeTotal(sources, 1, latestYear) > 0;
  const hasScope2 = getScopeTotal(sources, 2, latestYear) > 0;
  const hasScope3 = getScopeTotal(sources, 3, latestYear) > 0;
  const hasTargets = targets.length > 0;
  const hasActions = actions.length > 0;
  const hasIntensity = intLatest !== null;
  const scopeCoverage = [hasScope1, hasScope2, hasScope3].filter(Boolean).length;

  const readinessItems = [
    { label: "Escopo 1 reportado", ok: hasScope1 },
    { label: "Escopo 2 reportado", ok: hasScope2 },
    { label: "Escopo 3 reportado", ok: hasScope3 },
    { label: "Metas de redução definidas", ok: hasTargets },
    { label: "Plano de ações cadastrado", ok: hasActions },
    { label: "Indicadores de intensidade", ok: hasIntensity },
    { label: "Ações concluídas", ok: completed > 0 },
    { label: "Dois ou mais anos com inventário", ok: filledYears.length >= 2 },
    { label: "Verificação de terceira parte válida", ok: hasValidCertificate },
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
          <p className="text-xs text-muted-foreground">KPIs principais para apoiar a avaliação de sustentabilidade</p>
        </div>
      </div>

      {/* Readiness Score */}
      <Card className="border-emerald-200 dark:border-emerald-800">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Shield className="h-4 w-4 text-emerald-600" />
            Lista de conferência EcoVadis
          </CardTitle>
          <CardDescription>Itens de carbono e clima já preenchidos. É um apoio interno: não é a nota nem o critério oficial da EcoVadis.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-center">
            <ScoreRing
              score={readinessScore}
              label="Itens preenchidos"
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
              <span className="text-xs text-muted-foreground font-medium">Emissões totais ({latestYear})</span>
              <Leaf className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold">{fmt(totalLatest)}</p>
            <p className="text-xs text-muted-foreground">tCO₂e</p>
            <div className="flex items-center gap-1 mt-2 text-xs">
              <Variation value={variationYoY} reference={prevYear} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground font-medium">Variação vs. ano base ({baseYear})</span>
              <Target className="h-4 w-4 text-blue-600" />
            </div>
            <p className="text-2xl font-bold">{variationBase === null ? "—" : `${signed(variationBase)}%`}</p>
            <p className="text-xs text-muted-foreground">
              {fmt(totalBase)} → {fmt(totalLatest)} tCO₂e
            </p>
            <div className="flex items-center gap-1 mt-2 text-xs">
              {variationBase === null
                ? <span className="text-muted-foreground">Sem dois anos com dados para comparar</span>
                : <><TrendIcon value={variationBase} /><span className={trendColor(variationBase)}>{variationBase < 0 ? "Redução absoluta" : variationBase > 0 ? "Aumento absoluto" : "Estável"}</span></>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground font-medium">Intensidade ({latestYear})</span>
              <BarChart3 className="h-4 w-4 text-purple-600" />
            </div>
            {intLatest !== null ? (
              <>
                <p className="text-2xl font-bold">{intLatest.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}</p>
                <p className="text-xs text-muted-foreground">tCO₂e / t produzida</p>
                <div className="flex items-center gap-1 mt-2 text-xs">
                  <Variation value={intVariation} reference={prevYear} />
                </div>
              </>
            ) : (
              <>
                <p className="text-lg text-muted-foreground">—</p>
                <p className="text-xs text-muted-foreground">Cadastre dados de produção</p>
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
                  variant={getScopeTotal(sources, s as 1 | 2 | 3, latestYear) > 0 ? "default" : "outline"}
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
          <CardTitle className="text-sm">Emissões por escopo ({latestYear})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {([1, 2, 3] as const).map(scope => {
              const val = getScopeTotal(sources, scope, latestYear);
              const pct = totalLatest > 0 ? (val / totalLatest) * 100 : 0;
              const variation = prevYear === null || !hasScopeData(sources, scope, latestYear) ? null : percentChange(val, getScopeTotal(sources, scope, prevYear));
              const colors = { 1: "bg-scope1", 2: "bg-scope2", 3: "bg-scope3" };
              return (
                <div key={scope} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium">Escopo {scope}</span>
                    <span className="text-muted-foreground">
                      {fmt(val)} tCO₂e ({pct.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%)
                      {variation !== null && <span className={`ml-2 ${trendColor(variation)}`}>{signed(variation)}%</span>}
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
      {targets.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Target className="h-4 w-4" />
              Progresso das metas de redução
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TargetProgressList targets={targets} sources={sources} production={production} years={years} />
          </CardContent>
        </Card>
      )}

      {/* Actions Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Zap className="h-4 w-4" />
              Plano de ações de redução
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="flex items-center justify-center gap-1 mb-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                  <span className="text-lg font-bold">{completed}</span>
                </div>
                <span className="text-[10px] text-muted-foreground">Concluídas</span>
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
              {completed}/{totalActions} ações concluídas
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingDown className="h-4 w-4" />
              Impacto das ações
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Redução estimada total</p>
                <p className="text-lg font-bold">{fmt(totalEstReduction)}</p>
                <p className="text-[10px] text-muted-foreground">tCO₂e</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Estimativa das ações concluídas</p>
                <p className="text-lg font-bold text-green-600">{fmt(achievedReduction)}</p>
                <p className="text-[10px] text-muted-foreground">tCO₂e</p>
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
        Este resumo reúne indicadores de carbono e clima úteis para responder ao questionário da EcoVadis.
        Exporte o PDF para anexar como evidência; a avaliação e a nota são sempre da EcoVadis.
      </p>
    </div>
  );
}
