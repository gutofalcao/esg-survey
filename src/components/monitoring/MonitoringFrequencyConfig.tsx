import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useOrganization } from "@/contexts/OrganizationContext";
import type { EmissionSource } from "@/data/ghgData";
import { toast } from "@/hooks/use-toast";

type Frequency = NonNullable<EmissionSource["monitoringFrequency"]>;

export default function MonitoringFrequencyConfig({ sources, onChange }: { sources: EmissionSource[]; onChange: (id: string, frequency: Frequency) => Promise<boolean> }) {
  const { canWrite } = useOrganization();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-display">Frequência de monitoramento por fonte</CardTitle>
        <p className="text-sm text-muted-foreground">Ao trocar a frequência, os lançamentos anteriores continuam guardados, mas só os da nova frequência entram nos totais assim que o primeiro for salvo.</p>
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
            {sources.map(source => (
              <TableRow key={source.id}>
                <TableCell><Badge variant="outline">E{source.scope}</Badge></TableCell>
                <TableCell className="text-sm">{source.source}</TableCell>
                <TableCell>
                  <Select value={source.monitoringFrequency ?? "anual"} disabled={!canWrite}
                    onValueChange={async value => { if (await onChange(source.id, value as Frequency)) toast({ title: "Frequência atualizada" }); }}>
                    <SelectTrigger aria-label={`Frequência de ${source.source}`}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mensal">Mensal</SelectItem>
                      <SelectItem value="trimestral">Trimestral</SelectItem>
                      <SelectItem value="anual">Anual</SelectItem>
                    </SelectContent>
                  </Select>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
