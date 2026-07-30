# Redesign do frontend LoanFlow

Este documento registra a refatoração visual e de experiência executada no frontend Vue localizado em `web/`. O trabalho preserva Vue 3, Vite, Vue Router, Pinia, Axios, todas as rotas, os endpoints existentes e as regras de crédito da API.

## Diagnóstico inicial

Os principais problemas observados antes do redesign eram:

- CSS monolítico, com tokens, reset, layout e regras de componentes concentrados em um arquivo de quase mil linhas;
- hierarquia visual pouco diferenciada entre métricas, painéis, tabelas e ações;
- navegação responsiva baseada em uma barra horizontal, sem drawer acessível em telas pequenas;
- pouca separação visual entre a experiência do cliente e o backoffice;
- carregamentos representados apenas por texto e estados vazios sem contexto ou próximo passo;
- formatação de moeda e data duplicada em diversas telas;
- textos de status e motivos de decisão distribuídos entre componentes;
- login e cadastro visualmente genéricos, com proposta de valor e natureza demonstrativa pouco organizadas;
- fila administrativa sem busca ou sinalização explícita de prioridade;
- revisão administrativa com evidências e decisão competindo pela mesma hierarquia;
- confirmações sem ciclo completo de foco por teclado;
- densidade e responsividade inconsistentes entre desktop, tablet e celular.

## Direção visual

A interface adota uma linguagem de fintech contemporânea, sóbria e confiável, com influência editorial e industrial:

- base escura em verde quase preto;
- superfícies discretas e bordas finas para estruturar conteúdo sem excesso de cards;
- verde como acento de ação e orientação, sem dominar todos os elementos;
- amarelo, vermelho, azul e verde reservados a informação, atenção, erro e sucesso;
- tipografia condensada do sistema para títulos e números, com fonte sans-serif de alta legibilidade no corpo;
- escala baseada em 8 px, raios discretos e sombras usadas somente em camadas elevadas;
- páginas públicas assimétricas, com narrativa editorial à esquerda e tarefa objetiva à direita.

## Estrutura de estilos

O ponto de entrada `web/src/styles/main.css` agora apenas compõe três camadas:

- `tokens.css`: cores semânticas, tipografia, escala de espaçamento, raios, sombras, largura de conteúdo e transições;
- `base.css`: reset, elementos HTML, foco, inputs, botões, formulários, mensagens e utilitários globais;
- `layout.css`: grids, painéis, filtros, tabelas, detalhes e adaptações responsivas compartilhadas.

Regras específicas permanecem nos blocos `<style scoped>` dos componentes e páginas. Isso evita seletores globais acidentais e deixa a responsabilidade visual próxima do markup correspondente.

Os principais pontos de quebra são:

- até 767 px: autenticação compacta sem painel promocional, formulários e grids em uma coluna, filtros com rolagem horizontal e tabelas convertidas em cartões;
- de 768 a 1100 px: as telas de autenticação passam para uma coluna e priorizam o formulário;
- até 900 px: o fluxo de simulação passa para uma coluna;
- até 1023 px: sidebar se transforma em drawer com barra superior compacta;
- até 1180 px: métricas administrativas e dashboards passam de quatro/três para duas colunas.

## Componentes e utilitários

### Novos componentes

- `AuthLayout.vue`: estrutura editorial reutilizada por login e cadastro;
- `PageHeader.vue`: cabeçalho compacto, com slot opcional para ações;
- `MetricCard.vue`: métricas com tons e hierarquia consistentes;
- `EmptyState.vue`: estado vazio ou de erro com contexto e próximo passo;
- `LoadingSkeleton.vue`: carregamento visual com `aria-busy`;
- `ConfirmDialog.vue`: confirmação acessível com foco inicial, contenção de Tab, Escape e restauração do foco.

### Componentes modificados

- `AppShell.vue`: sidebar fixa no desktop, drawer no mobile, rota ativa, contexto cliente/admin, perfil e logout secundário;
- `LoanCard.vue`: formatação centralizada, hierarquia mais densa e link de detalhe explícito;
- `InstallmentTable.vue`: tabela responsiva, estados consistentes e ação de pagamento identificável;
- `StatusBadge.vue`: rótulos e tons centralizados, com indicador de cor acompanhado por texto.

### Utilitários centralizados

- `shared/formatters.ts`: moeda BRL, data pt-BR, percentual, CPF, somente dígitos e identificadores curtos;
- `shared/status.ts`: rótulos, tons e agrupamentos de status;
- `shared/loan-copy.ts`: tradução de motivos conhecidos da API e apresentação coerente da aprovação manual.

Os ícones usam `@lucide/vue`, sucessor oficial do pacote `lucide-vue-next`, que foi marcado como descontinuado durante a instalação.

## Decisões de UX por jornada

### Login e cadastro

- proposta de valor curta e natureza demonstrativa visível;
- formulário priorizado no mobile;
- labels associadas, dicas contextuais e estados inválidos;
- senha revelável por botão com nome acessível;
- cadastro dividido em identificação e perfil financeiro simulado;
- máscara de CPF e explicação clara para renda e score;
- cadastro público cria exclusivamente clientes e não envia `role`; contas administrativas são provisionadas apenas pelo seed interno;
- login oferece atalhos secundários para cliente e administrador demo, ambos autenticados pelo fluxo normal de JWT.

### Cliente

- dashboard cumprimenta o usuário e prioriza simulação, contratos em andamento e próxima parcela;
- simulação separa entrada, critérios educativos e resultado; alterar os campos invalida um resultado antigo;
- resultado explicita parcela, total, acréscimo, comprometimento e leitura da política antes da solicitação;
- listagem agrupa status equivalentes, mostra contagens e oferece acesso direto a uma nova simulação;
- detalhe exibe resumo do contrato, próximo vencimento, decisão, progresso e cronograma;
- pagamento continua demonstrativo, mas agora exige confirmação e mostra retorno de sucesso ou erro.

### Administração

- dashboard apresenta somente métricas acionáveis e a fila pendente recente;
- fila ganhou busca local por cliente, e-mail, CPF ou ID, filtro de prioridade e contagem de resultados;
- prioridade combina o status pendente com score abaixo de 650 ou comprometimento acima de 30%; essa leitura não substitui a decisão da API;
- tabela preserva densidade no desktop e vira cartões legíveis no mobile;
- revisão separa resumo, evidências, critérios atendidos/não atendidos, leitura da política e ação manual;
- aprovação e rejeição exigem confirmação; rejeição exige justificativa;
- propostas já decididas ficam em modo somente leitura.

## Acessibilidade

- link de salto para o conteúdo principal;
- foco visível em links, botões e campos;
- drawer com `aria-expanded`, `aria-controls`, fechamento por backdrop e Escape;
- labels vinculadas por `for`/`id`, `autocomplete`, `inputmode`, hints e `aria-invalid`;
- mensagens com `role="alert"`, `role="status"`, `aria-live` e carregamento com `aria-busy`;
- diálogo com `aria-modal`, título/descrição associados e navegação contida por Tab;
- status nunca depende somente da cor;
- suporte a `prefers-reduced-motion`;
- tabelas mantêm cabeçalhos no desktop e recebem rótulos por célula no mobile.

## Limitações dos dados e da API

- não existe endpoint agregado para a próxima parcela; o dashboard consulta os detalhes dos empréstimos aprovados para encontrar o próximo vencimento;
- busca e prioridade da fila são locais porque o endpoint administrativo atual oferece somente filtro opcional por status e não possui paginação;
- alguns motivos de decisão retornam em inglês; o frontend traduz somente as mensagens conhecidas e preserva textos livres registrados por administradores;
- a aprovação manual não substitui `decision_reason` no contrato atual; a camada de apresentação combina status e motivo conhecido para comunicar a decisão corretamente;
- o schema da API não aceita `role` no cadastro público e o serviço sempre persiste novos cadastros como `user`;
- pagamentos, renda e score são demonstrativos e não representam integrações financeiras reais.

## Como validar

Instale e gere o frontend:

```bash
cd web
npm install
npm run build
```

Para inspeção manual:

```bash
npm run web:dev:e2e
```

Abra `http://127.0.0.1:5173` e valide as rotas listadas no README. Os breakpoints usados na inspeção foram 360, 768, 1440 e 1920 px.

Para a suíte E2E determinística, que reserva a porta `5173` de forma estrita:

```bash
npm run test:e2e
```

Em terminais iniciados dentro de alguns editores baseados em Electron, remova a variável herdada somente para o runner:

```bash
env -u ELECTRON_RUN_AS_NODE npm run test:e2e
```

A suíte cobre autenticação, invalidação de sessão expirada, proteção de rotas, cadastro, drawer mobile, simulação, solicitação, filtros, pagamento demonstrativo, fila administrativa, aprovação e rejeição. As respostas da API são interceptadas, portanto a suíte valida o frontend sem substituir testes de integração com Fastify e PostgreSQL.

## Referências visuais

- [Login](screenshots/login.png)
- [Cadastro](screenshots/register.png)
- [Dashboard do cliente](screenshots/customer-dashboard.png)
- [Fila administrativa](screenshots/admin-loan-queue.png)
