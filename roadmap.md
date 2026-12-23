# Recomendações de redução por IA
- [x] Integrar análise segura do inventário por organização pelo AI Gateway.
- [x] Adicionar descrição da meta, seleção de ano e ações priorizadas em Metas & Ações.
- [x] Testar regras e verificar o fluxo autenticado no navegador.

# Cenários anuais e intensidade
- [x] Acrescentar premissas quantitativas por ação e base de produção/categorias da organização.
- [x] Comparar cenário sem novas ações com ações selecionadas por ano e intensidade.
- [x] Testar cálculos e verificar o fluxo autenticado.

# Inventários públicos de demonstração
- [x] Disponibilizar Suzano, Vale e Movida em área isolada dos registros oficiais, com fontes e limites.
- [x] Reutilizar gráficos e cálculos do aplicativo para cenários 2027–2029 e intensidade operacional publicada.
- [x] Testar valores e verificar seleção das empresas e cenários com conta conectada, inclusive no celular.

# Tela de clientes
- [x] Criar lista de clientes com busca, cadastro e edição de perfis e anos de inventário.
- [x] Abrir inventário e convites de cada cliente preservando as permissões existentes.
- [x] Conferir telas e regras com a Tuzzi existente, sem duplicar o cadastro nem enviar convites de teste.

# Relatórios por cliente
- [x] Criar seleção de cliente e anos com resumo do inventário e logotipo cadastrado.
- [x] Gerar prévia e baixar o PDF personalizado reutilizando o relatório existente.
- [x] Testar isolamento dos dados e conferir geração e download com conta conectada.
# Camada comercial
- [x] Definir cobrança única por ano de inventário fechado, sem mensalidade ou renovação automática.
- [x] Registrar pagamento por cartão diretamente no aplicativo e atualizar os Termos de Uso.
- [x] Registrar como proposta, sem ativar cobranças: R$ 4.900 por inventário reportado e R$ 2.900 para as primeiras 3 a 5 empresas piloto.
- [x] Registrar acesso à Plataforma durante toda a vigência contratada, permitindo coleta e revisão gradual dos dados para geração do inventário.
- [ ] Ativar o Paddle em ambiente de teste (não autorizado no momento).
- [ ] Criar produtos e preços no provedor com base na proposta registrada (somente após autorização).
- [x] Registrar como proposta a vigência de 18 meses por inventário: até 12 meses de coleta e acompanhamento e 6 meses para consolidação, revisão, fechamento e relatório.
- [ ] Implementar checkout por inventário e confirmação automática de pagamento (após ativação e criação dos produtos).
- [x] Identificar claramente os campos pendentes do fornecedor nas minutas legais, sem preencher dados fictícios.
- [ ] Completar os dados reais do fornecedor: razão social, nome fantasia, CNPJ, endereço, contatos, encarregado de dados e foro.

# Correções do diagnóstico pré-lançamento
- [x] Unificar o cálculo de emissões respeitando a unidade do fator (kg ou t) e o dado direto em tCO₂e, na tabela, nos formulários, na importação e nos lançamentos periódicos.
- [x] Separar o CO₂ biogênico da combustão e manter CH₄ e N₂O no Escopo 1; usar o GWP mantido no painel de administração.
- [x] Usar os anos do inventário da empresa na tabela e nos formulários de combustão e fugitivas.
- [x] Corrigir os fatores auxiliares de transporte (kg) e resíduos (t) e remover o fator padrão silencioso do SIN.
- [ ] Conferir os fatores anuais do SIN e dos combustíveis com as publicações oficiais (aguardando a planilha do MCTI/PBGHGP).
- [x] Reporte duplo do Escopo 2 (localização e mercado) lado a lado, com evidências, importação, relatórios, PDF e testes.
- [ ] Aceite explícito dos Termos no acesso com Google.
- [ ] Substituir a exclusão definitiva de empresa no Super Admin por cancelamento.
- [ ] Controle da vigência de 18 meses por inventário e envio automático de convites por e-mail.
