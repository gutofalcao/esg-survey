import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Tela de falha de leitura: um dado que não carregou nunca deve parecer um cadastro vazio. */
export default function LoadError({ title, description, onRetry, children }: { title: string; description: string; onRetry: () => void; children?: React.ReactNode }) {
  return (
    <div role="alert" className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="max-w-md space-y-4 text-center">
        <AlertTriangle className="mx-auto h-10 w-10 text-destructive" />
        <h1 className="text-xl font-display font-bold">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
        <div className="flex flex-wrap justify-center gap-2"><Button onClick={onRetry}>Tentar novamente</Button>{children}</div>
      </div>
    </div>
  );
}
