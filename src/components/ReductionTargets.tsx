import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { EmissionSource, ReductionTarget, getScopeTotal } from "@/data/ghgData";
import { Target } from "lucide-react";

interface Props {
  targets: ReductionTarget[];
  sources: EmissionSource[];
}

const scopeColors: Record<number, string> = {
  1: "text-scope1",
  2: "text-scope2",
  3: "text-scope3",
};

export default function ReductionTargets({ targets, sources }: Props) {
  const currentYear = new Date().getFullYear();

  return (
    <Card className="animate-fade-in" style={{ animationDelay: "350ms" }}>
      <CardHeader>
        <CardTitle className="font-display flex items-center gap-2">
          <Target className="h-5 w-5 text-primary" />
          Metas de Redução
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {targets.map(target => {
          const baseEmission = getScopeTotal(sources, target.scope, target.baseYear);
          const currentEmission = getScopeTotal(sources, target.scope, currentYear);
          const targetEmission = baseEmission * (1 - target.reductionPercent / 100);
          const totalReductionNeeded = baseEmission - targetEmission;
          const reductionAchieved = baseEmission - currentEmission;
          const progress = totalReductionNeeded > 0 ? Math.min(100, (reductionAchieved / totalReductionNeeded) * 100) : 0;

          return (
            <div key={target.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className={`font-display font-semibold text-sm ${scopeColors[target.scope]}`}>
                  Escopo {target.scope} — Meta {target.type === "absoluta" ? "Absoluta" : "de Intensidade"}
                </h4>
                <span className="text-xs text-muted-foreground">
                  Meta: -{target.reductionPercent}% até {target.targetYear} (base {target.baseYear})
                </span>
              </div>
              <Progress value={progress} className="h-2.5" />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{reductionAchieved.toLocaleString("pt-BR")} de {totalReductionNeeded.toLocaleString("pt-BR")} tCO₂e reduzidos</span>
                <span className="font-medium">{progress.toFixed(0)}%</span>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
