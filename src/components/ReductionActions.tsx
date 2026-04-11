import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ReductionAction, getCategoryLabel } from "@/data/ghgData";
import { CheckCircle2, Clock, PlayCircle, DollarSign } from "lucide-react";

interface Props {
  actions: ReductionAction[];
}

const statusConfig = {
  "planejada": { label: "Planejada", icon: Clock, className: "bg-scope3/15 text-scope3 border-scope3/30" },
  "em andamento": { label: "Em Andamento", icon: PlayCircle, className: "bg-scope2/15 text-scope2 border-scope2/30" },
  "concluída": { label: "Concluída", icon: CheckCircle2, className: "bg-primary/15 text-primary border-primary/30" },
};

export default function ReductionActions({ actions }: Props) {
  return (
    <Card className="animate-fade-in" style={{ animationDelay: "400ms" }}>
      <CardHeader>
        <CardTitle className="font-display">Ações de Redução de Emissões</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {actions.map(action => {
            const status = statusConfig[action.status];
            const StatusIcon = status.icon;
            return (
              <div key={action.id} className="rounded-lg border p-4 flex flex-col gap-3 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-display font-semibold text-sm leading-tight">{action.title}</h4>
                  <Badge variant="outline" className={`shrink-0 text-xs ${status.className}`}>
                    <StatusIcon className="h-3 w-3 mr-1" />
                    {status.label}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{action.description}</p>
                <div className="mt-auto space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      Escopo {action.scope} · {getCategoryLabel(action.scope, action.categoryId)}
                    </span>
                    <span className="font-semibold text-primary">-{action.estimatedReduction} tCO₂e</span>
                  </div>
                  {action.investmentBRL > 0 && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <DollarSign className="h-3 w-3" />
                      <span>Investimento: R$ {action.investmentBRL.toLocaleString("pt-BR")}</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground border-t pt-2">
                  <span>{action.responsible}</span>
                  <span>Prazo: {new Date(action.deadline).toLocaleDateString("pt-BR")}</span>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
