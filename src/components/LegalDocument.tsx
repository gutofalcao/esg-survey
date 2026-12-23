import { Link } from "react-router-dom";
import { ArrowLeft, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LEGAL_UPDATED_AT, type LegalSection } from "@/data/legalDocuments";

interface Props {
  title: string;
  sections: LegalSection[];
  other: { to: string; label: string };
}

export default function LegalDocument({ title, sections, other }: Props) {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container flex items-center justify-between gap-3 py-3">
          <Link to="/" className="flex items-center gap-2 font-display font-bold"><Leaf className="h-5 w-5 text-primary" />Inventário GEE</Link>
          <Button asChild variant="ghost" size="sm"><Link to="/"><ArrowLeft className="mr-1 h-4 w-4" />Voltar</Link></Button>
        </div>
      </header>
      <main className="container max-w-3xl py-10">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Última atualização: {LEGAL_UPDATED_AT}</p>
        <p role="note" className="mt-4 rounded-lg border border-accent bg-accent/10 p-3 text-sm">
          Minuta em revisão. Os trechos entre colchetes ainda serão preenchidos e o texto passará por revisão jurídica antes do lançamento comercial.
        </p>
        <div className="mt-8 space-y-8">
          {sections.map(section => (
            <section key={section.title} className="space-y-3">
              <h2 className="text-xl font-semibold">{section.title}</h2>
              {section.paragraphs?.map(text => <p key={text} className="leading-relaxed text-muted-foreground">{text}</p>)}
              {section.items && (
                <ul className="list-disc space-y-2 pl-5 leading-relaxed text-muted-foreground">
                  {section.items.map(item => <li key={item}>{item}</li>)}
                </ul>
              )}
            </section>
          ))}
        </div>
        <p className="mt-10 border-t pt-6 text-sm">Veja também: <Link to={other.to} className="font-medium text-primary underline underline-offset-4">{other.label}</Link></p>
      </main>
    </div>
  );
}
