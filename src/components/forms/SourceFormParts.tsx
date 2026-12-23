import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ConfirmDelete from "@/components/ConfirmDelete";
import { useOrganization } from "@/contexts/OrganizationContext";
import { YEARS, type EmissionSource } from "@/data/ghgData";
import { biogenicPair } from "@/lib/biogenicPair";
import { numberFrom, type YearText } from "@/lib/yearInputs";

export interface SourceFormProps {
  sources: EmissionSource[];
  /** Devolve true somente quando a gravação foi confirmada. */
  onAddSource: (source: EmissionSource | EmissionSource[]) => Promise<boolean>;
  onRemoveSource: (id: string | string[]) => Promise<boolean>;
  years?: number[];
}

export const sortedYears = (years?: number[]) => (years && years.length > 0 ? [...years] : [...YEARS]).sort((a, b) => a - b);

export function SourceFormCard({ title, subtitle, icon: Icon, iconColor, open, onOpenChange, form, children, wide = true }: {
  title: string; subtitle: string; icon: LucideIcon; iconColor: string; open: boolean; onOpenChange: (open: boolean) => void;
  form: ReactNode; children: ReactNode; wide?: boolean;
}) {
  const { canWrite } = useOrganization();
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div className="min-w-0">
          <CardTitle className="font-display flex items-center gap-2 text-base"><Icon className={`h-5 w-5 shrink-0 ${iconColor}`} /> {title}</CardTitle>
          <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
        </div>
        {canWrite && (
          <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogTrigger asChild><Button size="sm" className="gap-1 shrink-0"><Plus className="h-4 w-4" /> Adicionar</Button></DialogTrigger>
            <DialogContent className={`${wide ? "max-w-2xl" : "max-w-lg"} max-h-[90dvh] overflow-y-auto`}>
              <DialogHeader>
                <DialogTitle className="font-display">{title}</DialogTitle>
                <DialogDescription>{subtitle}</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4">{form}</div>
            </DialogContent>
          </Dialog>
        )}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/** Um campo por ano do inventário, com a prévia calculada pelo mesmo motor da gravação. */
export function YearFields({ idPrefix, label, years, values, onChange, preview }: {
  idPrefix: string; label: string; years: number[]; values: YearText; onChange: (values: YearText) => void;
  preview: (year: number, value: number) => ReactNode;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{label}</legend>
      <p className="text-xs text-muted-foreground">Deixe em branco o ano sem dado. Use 0 somente quando a fonte existiu e não teve consumo.</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {years.map(year => {
          const value = numberFrom(values[year]);
          return (
            <div key={year} className="space-y-1">
              <Label htmlFor={`${idPrefix}-${year}`} className="text-xs text-muted-foreground">{year}</Label>
              <Input id={`${idPrefix}-${year}`} type="number" min="0" step="any" value={values[year] ?? ""} onChange={e => onChange({ ...values, [year]: e.target.value })} />
              {value !== null && value > 0 && <div className="text-xs text-primary font-medium">{preview(year, value)}</div>}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}

const tonnes = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

export function SourceList({ sources, allSources, years, empty, detail, onRemoveSource }: {
  sources: EmissionSource[]; allSources: EmissionSource[]; years: number[]; empty: string;
  detail: (source: EmissionSource) => string; onRemoveSource: SourceFormProps["onRemoveSource"];
}) {
  const { canWrite } = useOrganization();
  if (sources.length === 0) return <p className="text-sm text-muted-foreground text-center py-4">{empty}</p>;
  return (
    <div className="space-y-2">
      {sources.map(source => {
        const pair = biogenicPair(allSources, source);
        const latestYear = [...years].reverse().find(year => source.years[year]) ?? years[years.length - 1];
        const entry = source.years[latestYear];
        return (
          <div key={source.id} className="flex items-center justify-between gap-3 p-3 rounded-lg border hover:bg-muted/50 transition-colors">
            <div className="min-w-0">
              <p className="text-sm font-medium break-words">{source.source}</p>
              <p className="text-xs text-muted-foreground break-words">{detail(source)}</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right">
                <p className="text-sm font-semibold tabular-nums">{entry ? `${tonnes(entry.emission)} ${source.isBiomass ? "t CO₂" : "tCO₂e"}` : "Sem dado"}</p>
                <p className="text-xs text-muted-foreground">{latestYear}{source.isBiomass ? " · fora dos totais" : ""}</p>
              </div>
              {canWrite && (
                <ConfirmDelete name={source.source}
                  description={pair ? "deixa de contar nos totais, junto com o CO₂ biogênico do mesmo consumo. Os registros continuam na trilha de auditoria." : undefined}
                  onConfirm={() => onRemoveSource(pair ? [source.id, pair.id] : source.id)} />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
