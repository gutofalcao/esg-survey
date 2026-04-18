import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { EmissionSource } from "@/data/ghgData";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

interface Props {
  sources: EmissionSource[];
  onChanged: () => void;
}

export default function MonitoringFrequencyConfig({ sources, onChanged }: Props) {
  const update = async (id: string, freq: string) => {
    const { error } = await (supabase as any).from("emission_sources").update({ monitoring_frequency: freq }).eq("id", id);
    if (error) { toast({ title: "Erro ao atualizar", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Frequência atualizada" });
    onChanged();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-display">Frequência de monitoramento por fonte</CardTitle>
        <p className="text-sm text-muted-foreground">Defina a granularidade dos lançamentos periódicos para cada fonte.</p>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Escopo</TableHead>
              <TableHead>Fonte</TableHead>
              <TableHead className="w-44">Frequência</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sources.length === 0 && (
              <TableRow><TableCell colSpan={3} className="text-center text-sm text-muted-foreground py-6">Sem fontes cadastradas.</TableCell></TableRow>
            )}
            {sources.map(s => {
              const freq = (s as any).monitoringFrequency ?? "anual";
              return (
                <TableRow key={s.id}>
                  <TableCell><Badge variant="outline">E{s.scope}</Badge></TableCell>
                  <TableCell className="text-sm">{s.source}</TableCell>
                  <TableCell>
                    <Select value={freq} onValueChange={v => update(s.id, v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mensal">Mensal</SelectItem>
                        <SelectItem value="trimestral">Trimestral</SelectItem>
                        <SelectItem value="anual">Anual</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
