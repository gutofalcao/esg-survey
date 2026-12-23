import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Sparkles, Loader2, ArrowRight, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { getCategoryLabel } from "@/data/ghgData";
import { adviceSchema, scenarioBaselineSchema } from "../../supabase/functions/recommend-reductions/contracts";
import ReductionScenarios from "@/components/ReductionScenarios";

const resultSchema = z.object({
  advice: adviceSchema,
  challenge: z.string(),
  generatedAt: z.string(),
  scenario: scenarioBaselineSchema,
  baseline: z.object({
    year: z.number(), total: z.number(), biogenic: z.number(),
    reportedSources: z.number(), missingSources: z.number(),
  }),
});
type Result = z.infer<typeof resultSchema>;
const number = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

export default function ReductionAdvisor({ organizationId, years, latestYear }: { organizationId: string; years: number[]; latestYear: number | null }) {
  const [year, setYear] = useState<number | undefined>(() => latestYear ?? [...years].sort((a, b) => b - a)[0]);
  const [challenge, setChallenge] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const active = useRef(true);
  const pending = useRef(false);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  useEffect(() => {
    if (year === undefined || !years.includes(year)) setYear([...years].sort((a, b) => b - a)[0]);
  }, [years, year]);

  async function analyze(event: React.FormEvent) {
    event.preventDefault();
    if (!year || pending.current || challenge.trim().length < 10) return;
    pending.current = true;
    setLoading(true);
    setError("");
    try {
      const { data, error: invocationError } = await supabase.functions.invoke("recommend-reductions", {
        body: { organizationId, year, challenge: challenge.trim() },
      });
      if (invocationError) {
        let message = "Não foi possível concluir a análise. Sua meta foi preservada; não haverá repetição automática.";
        if (invocationError.context instanceof Response) {
          const payload: unknown = await invocationError.context.json().catch(() => null);
          const parsed = z.object({ error: z.string() }).safeParse(payload);
          if (parsed.success) message = parsed.data.error;
        }
        throw new Error(message);
      }
      const parsed = resultSchema.safeParse(data);
      if (!parsed.success) throw new Error("A resposta da análise não pôde ser validada. Nenhuma alteração foi feita.");
      if (active.current) setResult(parsed.data);
    } catch (failure) {
      if (active.current) setError(failure instanceof Error ? failure.message : "Não foi possível analisar a meta.");
    } finally {
      pending.current = false;
      if (active.current) setLoading(false);
    }
  }

  return (
    <section aria-labelledby="reduction-advisor-title" className="space-y-5 border-b pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="reduction-advisor-title" className="flex items-center gap-2 text-lg font-semibold">
          <Sparkles className="h-5 w-5 text-primary" /> Recomendações de redução
        </h2>
        <Badge variant="secondary">Análise por IA</Badge>
      </div>
      <form onSubmit={analyze} className="space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-40 space-y-2">
            <Label htmlFor="advice-year">Ano de referência</Label>
            <Select value={year?.toString() ?? ""} onValueChange={v => setYear(Number(v))} disabled={loading || !years.length}>
              <SelectTrigger id="advice-year"><SelectValue placeholder="Selecione" /></SelectTrigger>
              <SelectContent>{[...years].sort((a, b) => b - a).map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {!years.length && <p className="text-sm text-muted-foreground">Nenhum ano cadastrado no inventário.</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="reduction-challenge">Meta ou desafio de redução</Label>
          <Textarea id="reduction-challenge" value={challenge} onChange={e => setChallenge(e.target.value)} maxLength={3000} disabled={loading} rows={4}
            placeholder="Ex.: reduzir 20% das emissões até 2030, priorizando eficiência dos fornos e medidas de baixo investimento."
            className="resize-y" />
          <div className="text-right text-xs text-muted-foreground">{challenge.length.toLocaleString("pt-BR")} / 3.000</div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={loading || !year || challenge.trim().length < 10} className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? "Analisando inventário…" : "Analisar meta"}
          </Button>
          <p className="text-xs text-muted-foreground">Recomendações consultivas, sujeitas à validação técnica. Não alteram o inventário.</p>
        </div>
      </form>
      {error && <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
      {result && (
        <div aria-live="polite" className="space-y-5">
          <div className="space-y-2 border-l-4 border-primary pl-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>Inventário {result.baseline.year}</span>
              <span>{number(result.baseline.total)} tCO₂e</span>
              <span>CO₂ biogênico separado: {number(result.baseline.biogenic)} t</span>
              <span>{new Date(result.generatedAt).toLocaleString("pt-BR")}</span>
            </div>
            <p className="text-sm font-medium break-words">Meta analisada: {result.challenge}</p>
            <p className="text-sm leading-relaxed break-words">{result.advice.summary}</p>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {result.advice.actions.map((action, index) => (
              <article key={`${action.priority}-${index}`} className="space-y-4 rounded-lg border bg-card p-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground">{action.priority}</span>
                  <div className="min-w-0 space-y-1">
                    <h3 className="font-semibold leading-snug break-words">{action.title}</h3>
                    <p className="text-xs text-muted-foreground break-words">Escopo {action.scope} · {getCategoryLabel(action.scope as 1 | 2 | 3, action.categoryId)}</p>
                  </div>
                </div>
                <dl className="space-y-3 text-sm leading-relaxed break-words">
                  <div><dt className="font-semibold">Evidência do inventário</dt><dd className="text-muted-foreground">{action.evidence}</dd></div>
                  <div><dt className="font-semibold">Justificativa da prioridade</dt><dd>{action.justification}</dd></div>
                  <div><dt className="font-semibold">Impacto potencial</dt><dd>{action.impact}</dd></div>
                </dl>
                <div className="flex flex-wrap gap-2 text-xs"><Badge variant="outline">Esforço {action.effort.toLowerCase()}</Badge><span className="text-muted-foreground">Prazo: {action.timeframe}</span></div>
                <ul className="space-y-2 border-t pt-3">{action.steps.map((step, i) => <li key={i} className="flex items-start gap-2 text-sm break-words"><ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-primary" /><span className="min-w-0">{step}</span></li>)}</ul>
              </article>
            ))}
          </div>
          <ReductionScenarios key={result.generatedAt} year={result.baseline.year} total={result.baseline.total} baseline={result.scenario} advice={result.advice} />
          <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
            <div><h3 className="mb-2 text-sm font-semibold">Premissas</h3><ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{result.advice.assumptions.map((item, i) => <li className="break-words" key={i}>{item}</li>)}</ul></div>
            <div><h3 className="mb-2 text-sm font-semibold">Limitações e dados necessários</h3><ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{result.baseline.missingSources > 0 && <li>{result.baseline.missingSources} fonte(s) sem lançamento no ano escolhido.</li>}{result.advice.limitations.map((item, i) => <li className="break-words" key={i}>{item}</li>)}</ul></div>
          </div>
        </div>
      )}
    </section>
  );
}