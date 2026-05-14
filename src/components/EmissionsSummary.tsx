import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmissionSource, getScopeTotal, getTotalEmissions, getBiomassTotal, getVariation, YEARS } from "@/data/ghgData";
import { TrendingDown, TrendingUp, Minus, Flame, Zap, Globe, Leaf } from "lucide-react";

interface Props {
  sources: EmissionSource[];
  years?: number[];
  selectedYear?: number;
  onYearChange?: (year: number) => void;
}

const scopeConfig = [
  { scope: 1 as const, label: "Escopo 1", icon: Flame, colorClass: "text-scope1" },
  { scope: 2 as const, label: "Escopo 2", icon: Zap, colorClass: "text-scope2" },
  { scope: 3 as const, label: "Escopo 3", icon: Globe, colorClass: "text-scope3" },
];

export default function EmissionsSummary({ sources, years, selectedYear, onYearChange }: Props) {
  const yearList = (years && years.length > 0 ? [...years] : [...YEARS]).sort((a, b) => a - b);
  const currentYear = selectedYear ?? yearList[yearList.length - 1];
  const currentIdx = yearList.indexOf(currentYear);
  const prevYear = currentIdx > 0 ? yearList[currentIdx - 1] : yearList[0];

  const total = getTotalEmissions(sources, currentYear);
  const prevTotal = getTotalEmissions(sources, prevYear);
  const totalVar = getVariation(total, prevTotal);
  const biomass = getBiomassTotal(sources, currentYear);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-sm font-semibold text-muted-foreground">Resumo de Emissões</h2>
        {onYearChange && yearList.length > 1 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Ano:</span>
            <Select value={String(currentYear)} onValueChange={(v) => onYearChange(Number(v))}>
              <SelectTrigger className="h-8 w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {yearList.map(y => (
                  <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-primary animate-fade-in">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total de Emissões ({currentYear})</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-display font-bold">{total.toLocaleString("pt-BR")}</p>
            <p className="text-xs text-muted-foreground">tCO₂e</p>
            <VariationBadge value={totalVar} sameAsPrev={currentIdx === 0} />
          </CardContent>
        </Card>

        {scopeConfig.map(({ scope, label, icon: Icon, colorClass }, i) => {
          const val = getScopeTotal(sources, scope, currentYear);
          const prev = getScopeTotal(sources, scope, prevYear);
          const variation = getVariation(val, prev);
          return (
            <Card key={scope} className="animate-fade-in" style={{ animationDelay: `${(i + 1) * 100}ms` }}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Icon className={`h-4 w-4 ${colorClass}`} />
                  {label} ({currentYear})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-display font-bold">{val.toLocaleString("pt-BR")}</p>
                <p className="text-xs text-muted-foreground">tCO₂e</p>
                <VariationBadge value={variation} sameAsPrev={currentIdx === 0} />
              </CardContent>
            </Card>
          );
        })}
      </div>

      {biomass > 0 && (
        <Card className="border-l-4 border-l-accent/50 animate-fade-in" style={{ animationDelay: "400ms" }}>
          <CardContent className="py-3 flex items-center gap-2 text-sm text-muted-foreground">
            <Leaf className="h-4 w-4 text-primary" />
            <span>Emissões de CO₂ biogênico (biomassa): <strong className="text-foreground">{biomass.toLocaleString("pt-BR")} tCO₂e</strong> — reportadas separadamente conforme GHG Protocol</span>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function VariationBadge({ value, sameAsPrev }: { value: number; sameAsPrev?: boolean }) {
  if (sameAsPrev) {
    return <div className="flex items-center gap-1 mt-2 text-xs font-medium text-muted-foreground"><Minus className="h-3 w-3" /><span>Sem ano anterior</span></div>;
  }
  const isPositive = value > 0;
  const isZero = Math.abs(value) < 0.1;
  const Icon = isZero ? Minus : isPositive ? TrendingUp : TrendingDown;
  const color = isZero ? "text-muted-foreground" : isPositive ? "text-destructive" : "text-primary";

  return (
    <div className={`flex items-center gap-1 mt-2 text-xs font-medium ${color}`}>
      <Icon className="h-3 w-3" />
      <span>{isZero ? "Estável" : `${Math.abs(value).toFixed(1)}% vs. ano anterior`}</span>
    </div>
  );
}
