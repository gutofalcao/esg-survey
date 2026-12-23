// Minutas dos documentos legais. Os campos entre colchetes dependem de dados do fornecedor
// e devem ser preenchidos (e o texto revisado por advogado) antes da divulgação comercial.
export const LEGAL_VERSION = "minuta-2026-12";
export const LEGAL_UPDATED_AT = "23/12/2026";

export const SELLER = {
  name: "[PENDENTE: razão social do fornecedor]",
  tradeName: "[PENDENTE: nome fantasia do fornecedor]",
  cnpj: "[PENDENTE: CNPJ do fornecedor]",
  address: "[PENDENTE: endereço completo do fornecedor]",
  email: "[PENDENTE: e-mail de contato do fornecedor]",
  dpoName: "[PENDENTE: nome do encarregado de dados]",
  dpoEmail: "[PENDENTE: e-mail do encarregado de dados]",
  forum: "[PENDENTE: cidade/UF do foro]",
};

export const SUPPLIER_PENDING_FIELDS = [
  { label: "Razão social", value: SELLER.name },
  { label: "Nome fantasia", value: SELLER.tradeName },
  { label: "CNPJ", value: SELLER.cnpj },
  { label: "Endereço completo", value: SELLER.address },
  { label: "E-mail de contato", value: SELLER.email },
  { label: "Encarregado de dados", value: SELLER.dpoName },
  { label: "E-mail do encarregado de dados", value: SELLER.dpoEmail },
  { label: "Cidade/UF do foro", value: SELLER.forum },
] as const;

export interface LegalSection {
  title: string;
  paragraphs?: string[];
  items?: string[];
}

export const termsSections: LegalSection[] = [
  {
    title: "1. Quem somos e o que este documento regula",
    paragraphs: [
      `Estes Termos de Uso regulam o acesso e o uso da plataforma Inventário GEE ("Plataforma"), fornecida por ${SELLER.name}, inscrita no CNPJ sob o nº ${SELLER.cnpj}, com endereço em ${SELLER.address} ("Fornecedor").`,
      "Ao criar uma conta, você declara que leu e aceita estes Termos e a Política de Privacidade. Se você usa a Plataforma em nome de uma empresa, declara ter poderes para vinculá-la a estes Termos.",
    ],
  },
  {
    title: "2. O serviço",
    paragraphs: ["A Plataforma é um software oferecido como serviço para elaborar, acompanhar e relatar inventários de emissões de gases de efeito estufa (Escopos 1, 2 e 3), incluindo:"],
    items: [
      "lançamento e importação de dados de atividade, com cálculo das emissões em tCO₂e;",
      "indicadores, comparativos entre anos e análise de intensidade;",
      "metas, ações e cenários de redução, com recomendações geradas por inteligência artificial;",
      "relatórios em PDF e histórico das alterações realizadas.",
    ],
  },
  {
    title: "3. Conta e acesso",
    items: [
      "Cada pessoa usa uma conta individual; as credenciais não devem ser compartilhadas.",
      "Quem cadastra uma empresa torna-se o seu proprietário na Plataforma e define quem mais terá acesso (administrador, editor ou leitor), por meio de convites.",
      "A empresa é responsável pelos atos das pessoas que convida e por revogar acessos que não sejam mais necessários.",
      "Avise o Fornecedor imediatamente em caso de uso não autorizado da sua conta.",
    ],
  },
  {
    title: "4. Responsabilidade pelos dados e pelos resultados",
    paragraphs: [
      "Os cálculos seguem a metodologia do Programa Brasileiro GHG Protocol e utilizam os potenciais de aquecimento global do IPCC AR5. Os resultados dependem diretamente dos dados de atividade, dos fatores de emissão e dos limites informados pela empresa, que é a única responsável pela sua veracidade, completude e adequação.",
      "A Plataforma não substitui a verificação por terceira parte, nem constitui consultoria jurídica, contábil ou regulatória. O relatório gerado não é, por si só, um documento verificado ou certificado.",
      "As recomendações e os cenários de redução gerados por inteligência artificial são estimativas de apoio à decisão. Não representam garantia de resultado e devem ser avaliados tecnicamente pela empresa antes de qualquer investimento ou divulgação.",
    ],
  },
  {
    title: "5. Planos, preços e pagamento",
    paragraphs: [
      "A cobrança é feita por inventário reportado: um pagamento único para cada inventário, correspondente a um CNPJ e um ano de referência. Não há mensalidade nem renovação automática.",
      "O pagamento é feito por cartão, diretamente na Plataforma, pelo próprio cliente. Cada pagamento corresponde a um inventário reportado.",
      "O valor contratado dá acesso à Plataforma durante toda a vigência vinculada ao inventário, permitindo coletar, lançar, revisar e consolidar os dados gradualmente, sem prejuízo à geração do inventário ao final do período. Como proposta padrão, a vigência é de 18 meses contados da ativação do inventário, abrangendo coleta e acompanhamento, consolidação, revisões, fechamento e emissão do relatório. A duração aplicável consta da proposta comercial aceita pela empresa.",
      "Os valores e o que está incluído em cada inventário serão descritos na proposta comercial ou na página de preços aceita pela empresa. [A definir: condições de reembolso.]",
      "Durante o período de acesso antecipado, o uso pode ser oferecido sem cobrança, a critério do Fornecedor, que comunicará com antecedência o início de qualquer cobrança.",
    ],
  },
  {
    title: "6. Uso permitido",
    paragraphs: ["Não é permitido:"],
    items: [
      "usar a Plataforma para fins ilícitos ou para inserir dados que você não tem direito de utilizar;",
      "tentar acessar dados de outras empresas ou contornar os controles de acesso;",
      "copiar, revender ou sublicenciar a Plataforma sem autorização escrita;",
      "fazer engenharia reversa ou interferir no funcionamento do serviço.",
    ],
  },
  {
    title: "7. Propriedade intelectual e dados da empresa",
    paragraphs: [
      "O software, a marca e os materiais da Plataforma pertencem ao Fornecedor. A empresa recebe uma licença de uso limitada, não exclusiva e intransferível, enquanto durar a contratação.",
      "Os dados inseridos pela empresa e os relatórios gerados a partir deles pertencem à empresa. O Fornecedor os utiliza apenas para prestar o serviço, conforme a Política de Privacidade.",
    ],
  },
  {
    title: "8. Guarda dos registros e histórico",
    paragraphs: [
      "Para preservar a rastreabilidade exigida em auditorias, os registros do inventário não são apagados dentro da Plataforma: são cancelados e permanecem guardados, e as alterações ficam registradas em um histórico com autor e data.",
      "Ao término da contratação, a empresa pode solicitar a exportação dos seus dados e, depois disso, a sua eliminação, ressalvadas as hipóteses legais de conservação.",
    ],
  },
  {
    title: "9. Disponibilidade e suporte",
    paragraphs: [
      "O Fornecedor emprega esforços razoáveis para manter a Plataforma disponível, mas não garante funcionamento ininterrupto ou livre de erros. Manutenções e atualizações podem causar indisponibilidades temporárias.",
      `O suporte é prestado pelo e-mail ${SELLER.email}. [A definir: horário de atendimento e prazos de resposta.]`,
    ],
  },
  {
    title: "10. Limitação de responsabilidade",
    paragraphs: [
      "Na extensão permitida pela lei, o Fornecedor não responde por lucros cessantes, danos indiretos, multas ou perdas decorrentes de dados incorretos informados pela empresa, de decisões tomadas com base nos resultados ou do uso dos relatórios perante terceiros.",
      "[A definir com assessoria jurídica: limite máximo de responsabilidade, por exemplo, o valor pago pela empresa nos 12 meses anteriores ao evento.]",
    ],
  },
  {
    title: "11. Suspensão e encerramento",
    paragraphs: [
      "A empresa pode encerrar o uso a qualquer momento. O Fornecedor pode suspender ou encerrar o acesso em caso de descumprimento destes Termos, falta de pagamento ou risco à segurança, comunicando a empresa sempre que possível.",
    ],
  },
  {
    title: "12. Alterações destes Termos",
    paragraphs: [
      "Estes Termos podem ser atualizados. Mudanças relevantes serão comunicadas na Plataforma ou por e-mail com antecedência razoável. O uso continuado após a vigência da nova versão significa concordância.",
    ],
  },
  {
    title: "13. Lei aplicável e foro",
    paragraphs: [`Estes Termos são regidos pelas leis brasileiras. Fica eleito o foro de ${SELLER.forum} para resolver eventuais controvérsias, salvo disposição legal em contrário.`],
  },
];

export const privacySections: LegalSection[] = [
  {
    title: "1. A quem esta política se aplica",
    paragraphs: [
      `Esta Política explica como ${SELLER.name}, CNPJ nº ${SELLER.cnpj}, com endereço em ${SELLER.address} ("Fornecedor"), trata dados pessoais na plataforma Inventário GEE, de acordo com a Lei nº 13.709/2018 (Lei Geral de Proteção de Dados — LGPD).`,
    ],
  },
  {
    title: "2. Papéis no tratamento",
    items: [
      "Dados da sua conta (cadastro e acesso): o Fornecedor atua como controlador.",
      "Dados inseridos pela empresa cliente no inventário, inclusive dados de seus colaboradores: a empresa cliente é a controladora e o Fornecedor atua como operador, seguindo as instruções da empresa.",
    ],
  },
  {
    title: "3. Dados que tratamos",
    items: [
      "Conta: e-mail, senha (armazenada de forma protegida, nunca em texto legível) e, no acesso com Google, os dados básicos de identificação fornecidos por esse serviço.",
      "Empresa: razão social, CNPJ, setor, endereço, logotipo e nome, cargo e e-mail do responsável pelo inventário.",
      "Equipe: e-mails convidados, perfil de acesso de cada pessoa e situação dos convites.",
      "Inventário: dados de atividade, fatores, produção, metas, ações e certificados. Em regra são dados da empresa, e não dados pessoais.",
      "Histórico: registro de quem criou, alterou ou cancelou cada informação, e quando.",
      "Aceite: data e versão dos Termos de Uso e desta Política aceitos no cadastro.",
      "Uso do site: páginas visitadas e cliques na versão publicada, para entender como a Plataforma é utilizada.",
    ],
  },
  {
    title: "4. Para que usamos e com qual base legal",
    items: [
      "Criar e manter a conta e prestar o serviço contratado — execução de contrato (art. 7º, V).",
      "Manter o histórico de alterações e a guarda dos registros — cumprimento de obrigação legal ou regulatória e legítimo interesse na rastreabilidade (art. 7º, II e IX).",
      "Segurança, prevenção a fraudes e melhoria da Plataforma — legítimo interesse (art. 7º, IX).",
      "Comunicações sobre o serviço, como convites e avisos — execução de contrato.",
    ],
  },
  {
    title: "5. Inteligência artificial",
    paragraphs: [
      "Quando um usuário solicita a análise de uma meta de redução, os totais do inventário da empresa e o texto da meta são enviados a um provedor de modelos de inteligência artificial para gerar as recomendações. Essa análise só ocorre a pedido do usuário, não altera o inventário e não toma decisões automatizadas sobre pessoas.",
      "Recomendamos não incluir dados pessoais no texto da meta.",
    ],
  },
  {
    title: "6. Com quem compartilhamos",
    paragraphs: ["Não vendemos dados pessoais. O compartilhamento ocorre apenas com:"],
    items: [
      "prestadores que sustentam a Plataforma (hospedagem em nuvem, banco de dados, envio de e-mails e modelos de inteligência artificial) — [A definir: lista de prestadores e países onde os dados são tratados];",
      "pessoas da própria empresa cliente autorizadas por ela;",
      "autoridades, quando houver obrigação legal ou ordem válida.",
    ],
  },
  {
    title: "7. Transferência internacional",
    paragraphs: ["[A definir] Parte dos prestadores pode tratar dados fora do Brasil. Nesses casos, a transferência seguirá as hipóteses e salvaguardas previstas nos arts. 33 a 36 da LGPD."],
  },
  {
    title: "8. Por quanto tempo guardamos",
    paragraphs: [
      "Os dados da conta são mantidos enquanto ela estiver ativa. Os registros do inventário e o histórico de alterações são conservados durante a contratação, porque a rastreabilidade exige que nada seja apagado dentro da Plataforma.",
      "Após o encerramento, os dados são eliminados ou anonimizados mediante solicitação da empresa, ressalvados os prazos legais de guarda. [A definir: prazo de retenção após o encerramento.]",
    ],
  },
  {
    title: "9. Segurança",
    items: [
      "cada empresa acessa somente os próprios dados, com perfis de proprietário, administrador, editor e leitor;",
      "comunicação criptografada entre o navegador e a Plataforma;",
      "logotipos e arquivos guardados em área privada;",
      "histórico de alterações que não pode ser editado pelos usuários.",
    ],
  },
  {
    title: "10. Seus direitos",
    paragraphs: [
      "Nos termos do art. 18 da LGPD, você pode solicitar confirmação do tratamento, acesso, correção, anonimização ou eliminação de dados desnecessários, portabilidade, informação sobre compartilhamentos e revisão de consentimentos.",
      `Para dados inseridos por uma empresa cliente, o pedido deve ser dirigido primeiro a essa empresa, que é a controladora. Para os demais, escreva para ${SELLER.dpoEmail}. Você também pode recorrer à Autoridade Nacional de Proteção de Dados (ANPD).`,
    ],
  },
  {
    title: "11. Cookies e armazenamento no navegador",
    paragraphs: ["Usamos apenas o armazenamento necessário para manter você conectado e lembrar para onde voltar após o acesso. Não usamos cookies de publicidade."],
  },
  {
    title: "12. Encarregado e contato",
    paragraphs: [`Encarregado pelo tratamento de dados pessoais: ${SELLER.dpoName} — ${SELLER.dpoEmail}. Dúvidas gerais: ${SELLER.email}.`],
  },
  {
    title: "13. Alterações desta política",
    paragraphs: ["Esta Política pode ser atualizada. A data da última atualização aparece no topo da página e mudanças relevantes serão comunicadas na Plataforma ou por e-mail."],
  },
];
