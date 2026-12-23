import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, BarChart3, FileCheck2, FileSpreadsheet, History, Leaf, ShieldCheck, Target } from "lucide-react";

const SIGNUP = "/auth?modo=cadastro";

const standards = ["Programa Brasileiro GHG Protocol (FGV)", "ISO 14064-1", "GWP do IPCC AR5", "EcoVadis e CDP"];

const features = [
  { icon: BarChart3, title: "Escopos 1, 2 e 3 em um só lugar", text: "Combustão, frota, fugitivas, processos, eletricidade (localização e mercado), transporte, viagens e resíduos, com os 7 gases do protocolo." },
  { icon: FileCheck2, title: "Relatório em PDF com a sua marca", text: "Capa, gráficos, notas metodológicas e declaração de conformidade, com prévia na tela antes de baixar." },
  { icon: History, title: "Histórico de cada alteração", text: "Nada é apagado: lançamentos são cancelados e toda mudança fica registrada com autor, data e valor anterior." },
  { icon: FileSpreadsheet, title: "Importação por planilha", text: "Traga os dados que hoje estão no Excel usando o modelo padronizado, com conferência antes de confirmar." },
  { icon: Target, title: "Metas e cenários de redução", text: "Descreva o desafio, receba ações priorizadas e veja o efeito ano a ano nas emissões e na intensidade." },
  { icon: ShieldCheck, title: "Cada empresa vê só os seus dados", text: "Perfis de proprietário, administrador, editor e leitor, com convites por empresa." },
];

const steps = [
  { title: "Crie sua conta", text: "Cadastre-se com e-mail ou Google." },
  { title: "Cadastre a empresa", text: "Informe nome, CNPJ, setor e os anos do inventário. Você passa a ser o proprietário." },
  { title: "Lance ou importe os dados", text: "Preencha por escopo ou envie a planilha modelo. Os totais em tCO₂e são calculados na hora." },
  { title: "Gere o relatório", text: "Acompanhe os indicadores e baixe o PDF para clientes, auditorias e questionários." },
];

const drivers = [
  { title: "Mercado regulado de carbono", text: "A Lei nº 15.042/2024 criou o Sistema Brasileiro de Comércio de Emissões (SBCE), com obrigações de monitoramento e relato para grandes emissores." },
  { title: "Divulgação de sustentabilidade", text: "A Resolução CVM 193 trouxe ao Brasil os padrões IFRS S1 e S2 para companhias abertas, que passam a pedir dados de emissões da cadeia de fornecimento." },
  { title: "Exigência dos clientes", text: "Montadoras e grandes compradores já solicitam inventários de fornecedores em avaliações como EcoVadis e CDP." },
];

// Proporções meramente ilustrativas do painel de apresentação; não representam nenhuma empresa.
const sample = [
  { label: "Escopo 1", width: "72%", color: "bg-scope1" },
  { label: "Escopo 2", width: "14%", color: "bg-scope2" },
  { label: "Escopo 3", width: "38%", color: "bg-scope3" },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b bg-card">
        <div className="container flex items-center justify-between gap-3 py-3">
          <Link to="/" className="flex items-center gap-2 whitespace-nowrap font-display text-base font-bold sm:text-lg">
            <Leaf className="h-6 w-6 text-primary" />Inventário GEE
          </Link>
          <nav className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm"><Link to="/auth">Entrar</Link></Button>
            <Button asChild size="sm"><Link to={SIGNUP}>Criar conta</Link></Button>
          </nav>
        </div>
      </header>

      <main>
        <section className="border-b bg-card">
          <div className="container grid items-center gap-10 py-14 md:py-20 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="space-y-6">
              <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
                Acesso antecipado para a indústria
              </p>
              <h1 className="text-balance text-4xl font-bold leading-tight tracking-tight md:text-5xl">
                O inventário de emissões da sua indústria, pronto para auditoria.
              </h1>
              <p className="max-w-xl text-lg text-muted-foreground">
                Substitua as planilhas por um inventário de gases de efeito estufa calculado conforme o GHG Protocol, com histórico de alterações e relatório em PDF para clientes e verificadores.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg"><Link to={SIGNUP}>Cadastrar minha empresa<ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
                <Button asChild size="lg" variant="outline"><Link to="/auth">Já tenho conta</Link></Button>
              </div>
            </div>

            <div aria-hidden="true" className="rounded-2xl border bg-background p-6 shadow-lg">
              <div className="flex items-center justify-between">
                <p className="font-display font-semibold">Emissões por escopo</p>
                <span className="rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground">Exemplo ilustrativo</span>
              </div>
              <div className="mt-6 space-y-5">
                {sample.map(row => (
                  <div key={row.label} className="space-y-1.5">
                    <p className="text-sm text-muted-foreground">{row.label}</p>
                    <div className="h-3 rounded-full bg-muted"><div className={`h-3 rounded-full ${row.color}`} style={{ width: row.width }} /></div>
                  </div>
                ))}
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3 border-t pt-5 text-sm">
                <div><p className="text-muted-foreground">Fórmula</p><p className="font-medium">Dado × Fator × GWP ÷ 1000</p></div>
                <div><p className="text-muted-foreground">Indicador</p><p className="font-medium">tCO₂e por tonelada produzida</p></div>
              </div>
            </div>
          </div>
        </section>

        <section aria-label="Referências metodológicas" className="border-b">
          <ul className="container flex flex-wrap items-center justify-center gap-x-8 gap-y-2 py-5 text-sm text-muted-foreground">
            {standards.map(item => <li key={item} className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-primary" />{item}</li>)}
          </ul>
        </section>

        <section className="container py-16">
          <div className="max-w-2xl space-y-3">
            <h2 className="text-3xl font-bold tracking-tight">Do lançamento ao relatório, sem fórmulas quebradas</h2>
            <p className="text-muted-foreground">Feito para quem responde pela qualidade, meio ambiente e ESG em indústrias que fornecem para grandes cadeias.</p>
          </div>
          <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, text }) => (
              <div key={title} className="space-y-2">
                <Icon className="h-6 w-6 text-primary" />
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-y bg-card">
          <div className="container py-16">
            <h2 className="text-3xl font-bold tracking-tight">Como começar</h2>
            <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step, index) => (
                <li key={step.title} className="space-y-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary font-display font-bold text-primary-foreground">{index + 1}</span>
                  <h3 className="text-lg font-semibold">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="container py-16">
          <div className="max-w-2xl space-y-3">
            <h2 className="text-3xl font-bold tracking-tight">Por que organizar o inventário agora</h2>
            <p className="text-muted-foreground">O pedido pelo inventário de emissões está chegando por lei, pelo mercado de capitais e pelos próprios clientes.</p>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {drivers.map(driver => (
              <div key={driver.title} className="rounded-xl border-l-4 border-accent bg-card p-5">
                <h3 className="font-semibold">{driver.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{driver.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-primary text-primary-foreground">
          <div className="container flex flex-col items-start gap-6 py-14 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl space-y-2">
              <h2 className="text-3xl font-bold tracking-tight">Comece pelo primeiro ano do seu inventário</h2>
              <p className="text-primary-foreground/80">Crie a conta, cadastre a empresa e faça os primeiros lançamentos em poucos minutos.</p>
            </div>
            <Button asChild size="lg" variant="secondary"><Link to={SIGNUP}>Cadastrar minha empresa<ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          </div>
        </section>
      </main>

      <footer className="container flex flex-col gap-2 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2"><Leaf className="h-4 w-4 text-primary" />Inventário GEE</p>
        <nav aria-label="Documentos legais" className="flex gap-4">
          <Link to="/termos" className="hover:text-foreground hover:underline">Termos de Uso</Link>
          <Link to="/privacidade" className="hover:text-foreground hover:underline">Política de Privacidade</Link>
        </nav>
      </footer>
    </div>
  );
}
