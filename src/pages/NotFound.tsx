import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="space-y-4 text-center">
        <h1 className="text-4xl font-display font-bold">404</h1>
        <p className="text-muted-foreground">Esta página não existe ou mudou de endereço.</p>
        <Button asChild><Link to="/">Voltar ao início</Link></Button>
      </div>
    </main>
  );
}
