import { Target } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { EmissionSource, ReductionTarget } from "@/data/ghgData";
import { targetProgress, type ProductionLike } from "@/lib/targetProgress";

interface Props {
  targets: ReductionTarget[];
  sources: EmissionSource[];
  production: ProductionLike[];
  years?: number[];
}

const scopeColors: Record<number, string> = { 1: "text-scope1", 2: "text-scope2", 3: "text-scope3" };
const number = (value: number, digits: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: digits });

/** Andamento das metas; usado também no resumo EcoVadis. */
export function TargetProgressList({ targets, sources, production, years }: Props) {
  return (
    <div className="space-y-6">
      {targets.map(target => {
        const result = targetProgress(target, sources, production, years);
        const digits = target.type === "intensidade" ? 4 : 2;
        return (
          <div key={target.id} className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <h4 className={`font-display font-semibold text-sm ${scopeColors[target.scope]}`}>
                Escopo {target.scope} — Meta {target.type === "absoluta" ? "Absoluta" : "de Intensidade"}
              </h4>
              <span className="text-xs text-muted-foreground">Meta: -{number(target.reductionPercent, 1)}% até {target.targetYear} (base {target.baseYear})</span>
            </div>
            {result.status === "missing" ? (
              <p className="text-xs text-muted-foreground">{result.reason}</p>
            ) : (
              <>
                <Progress value={result.progress} className="h-2.5" aria-label={`Andamento da meta do Escopo ${target.scope}`} />
                <div className="flex flex-wrap justify-between gap-x-4 text-xs text-muted-foreground">
                  <span>
                    {result.reductionPercent >= 0 ? "Redução" : "Aumento"} de {number(Math.abs(result.reductionPercent), 1)}% em {result.year}: {number(result.base, digits)} → {number(result.current, digits)} {result.unit} (meta {number(result.goal, digits)})
                  </span>
                  <span className="font-medium">{number(result.progress, 0)}% da meta</span>
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function ReductionTargets(props: Props) {
  if (props.targets.length === 0) return null;
  return (
    <Card className="animate-fade-in">
      <CardHeader>
        <CardTitle className="font-display flex items-center gap-2"><Target className="h-5 w-5 text-primary" />Andamento das metas</CardTitle>
        <p className="text-xs text-muted-foreground">Comparação entre o ano base e o último ano com inventário. No Escopo 2 vale o método de localização.</p>
      </CardHeader>
      <CardContent><TargetProgressList {...props} /></CardContent>
    </Card>
  );
}
