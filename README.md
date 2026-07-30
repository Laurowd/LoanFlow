# LoanFlow

[![CI](https://github.com/Laurowd/Loan-Management-API/actions/workflows/ci.yml/badge.svg)](https://github.com/Laurowd/Loan-Management-API/actions/workflows/ci.yml)

LoanFlow é um MVP full stack de gestão de empréstimos criado para demonstrar uma jornada de crédito completa: cadastro, autenticação, simulação, aprovação automática ou manual, cronograma de parcelas, pagamento demonstrativo e operação administrativa.

> Este projeto usa dados e pagamentos fictícios. Ele é adequado para estudo, demonstração e portfólio; não deve processar crédito real sem as adaptações descritas em [Limites do projeto](#limites-do-projeto).

![Tela de login do LoanFlow](docs/screenshots/login.png)

Outras telas: [cadastro](docs/screenshots/register.png), [painel do cliente](docs/screenshots/customer-dashboard.png) e [fila administrativa](docs/screenshots/admin-loan-queue.png).

## Funcionalidades

- cadastro público exclusivo para clientes;
- login com JWT e navegação por perfil;
- simulação com acréscimo demonstrativo fixo de 5%;
- aprovação automática ou encaminhamento para análise manual;
- dashboards de cliente e administrador;
- listagem, detalhe e cronograma de empréstimos;
- pagamento fictício de parcelas;
- aprovação e rejeição administrativa com confirmação;
- contas e dados opcionais para demonstração.

## Regra de aprovação

Uma proposta é aprovada automaticamente quando atende simultaneamente a estes critérios:

1. valor solicitado de até R$ 5.000;
2. score simulado de pelo menos 650;
3. parcela de até 30% da renda mensal.

Quando algum critério não é atendido, a proposta recebe o status `pending_review` e entra na fila administrativa.

## Tecnologias

### Backend

- Node.js, TypeScript e Fastify;
- OpenAPI 3.0 e Swagger UI;
- PostgreSQL com `postgres.js` e migrations versionadas pelo Prisma;
- JWT e bcrypt;
- testes com `node:test`.

### Frontend

- Vue 3 e Vite;
- Vue Router e Pinia;
- Axios;
- Lucide;
- Cypress.

## Estrutura

```text
.
├── .github/workflows/     # integração contínua
├── src/
│   ├── controllers/       # tradução entre HTTP e serviços
│   ├── services/          # regras de negócio
│   ├── repositories/      # acesso ao PostgreSQL
│   ├── routes/            # rotas e schemas HTTP
│   ├── middlewares/       # autenticação e autorização
│   └── scripts/           # reset e seed do banco
├── prisma/                # schema declarativo e histórico de migrations
├── web/                   # aplicação Vue
├── cypress/               # testes de interface com API simulada
├── docs/                  # decisões e referências visuais
└── compose.yaml           # PostgreSQL local isolado
```

## Pré-requisitos

- Node.js 24 LTS recomendado;
- npm 10 ou superior;
- Docker com Docker Compose.

Confira as versões instaladas:

```bash
node --version
npm --version
docker --version
docker compose version
```

## Início rápido

### 1. Backend e banco

Na raiz do repositório:

```bash
cp .env.example .env
npm install
npm run db:up
npm run db:deploy
npm run dev
```

O PostgreSQL local fica disponível apenas em `127.0.0.1:5433`, e a API inicia em:

```text
http://localhost:3333
```

Valide a API:

```bash
curl http://localhost:3333
```

Resposta esperada:

```json
{ "status": "ok", "name": "LoanFlow API" }
```

### 2. Frontend

Em outro terminal, a partir da raiz:

```bash
cp web/.env.example web/.env
cd web
npm install
npm run dev
```

Abra:

```text
http://localhost:5173
```

## Swagger e OpenAPI

Com a API em execução, a documentação interativa fica disponível em:

```text
http://localhost:3333/docs
```

O contrato também pode ser consumido diretamente:

```text
http://localhost:3333/docs/json
http://localhost:3333/docs/yaml
```

Para testar rotas protegidas:

1. execute `POST /auth/login`;
2. copie o valor de `token` da resposta;
3. clique em **Authorize** no Swagger UI;
4. informe somente o token JWT, sem adicionar o prefixo `Bearer`.

O documento descreve bodies, parâmetros, filtros, respostas, erros e autenticação de todas as rotas. Os endpoints de documentação são públicos neste MVP; restrinja-os no proxy ou por autenticação antes de expor uma implantação real.

## Migrations com Prisma

O estado esperado do banco está descrito em `prisma/schema.prisma`. O histórico SQL fica em `prisma/migrations` e inclui as constraints que o Prisma Schema não representa diretamente.

Para criar uma migration durante o desenvolvimento:

```bash
npm run db:migrate -- --name descricao_da_alteracao
```

Para aplicar migrations pendentes sem apagar dados:

```bash
npm run db:deploy
```

Em CI, staging e produção, use somente `db:deploy`. O comando `db:create` foi mantido como alias compatível de `db:deploy` e deixou de resetar tabelas.

Confira o estado do histórico com:

```bash
npm run db:status
npm run db:validate
```

### Adotar as migrations em um banco criado pela versão anterior

Se o banco já foi criado pelo antigo `db:create` e não recebeu alterações manuais de estrutura, faça backup e registre a migration de baseline sem tentar recriar as tabelas:

```bash
npm exec prisma -- migrate resolve --applied 20260729000000_baseline
npm run db:deploy
```

O segundo comando aplica a migration incremental de timestamps e índices. Não marque a baseline como aplicada em um banco com estrutura desconhecida; compare o schema ou recrie somente um banco de desenvolvimento descartável.

### Reset de desenvolvimento

`npm run db:reset` apaga o schema configurado, reaplica todas as migrations e perde os dados. O wrapper é liberado automaticamente somente para o banco local `loanflow`. Para outro banco ou host remoto, ele recusa a execução, a menos que o operador confirme conscientemente:

```ini
ALLOW_DATABASE_RESET=true
```

Nunca habilite essa variável em produção. Para um sistema real, substitua o reset por migrações versionadas e use um banco ou schema exclusivo.

## Variáveis de ambiente

### Backend — `.env`

| Variável               | Obrigatória | Uso                                                              |
| ---------------------- | ----------- | ---------------------------------------------------------------- |
| `DATABASE_URL`         | sim         | conexão PostgreSQL                                               |
| `DATABASE_SSL`         | não         | use `true` quando o provedor exigir SSL                          |
| `JWT_SECRET`           | sim         | assinatura dos tokens; troque o valor de exemplo                 |
| `PORT`                 | não         | porta da API, padrão `3333`                                      |
| `ALLOW_DATABASE_RESET` | não         | confirmação explícita para `db:reset` fora do banco local padrão |
| `DEMO_MODE`            | não         | habilita o seed demonstrativo                                    |
| `DEMO_USER_EMAIL`      | no demo     | e-mail do cliente demo                                           |
| `DEMO_USER_PASSWORD`   | no demo     | senha do cliente demo                                            |
| `DEMO_ADMIN_EMAIL`     | no demo     | e-mail do administrador demo                                     |
| `DEMO_ADMIN_PASSWORD`  | no demo     | senha do administrador demo                                      |

Para gerar um segredo JWT de desenvolvimento:

```bash
openssl rand -hex 32
```

Copie o resultado para `JWT_SECRET`. Não reutilize o segredo de exemplo fora do ambiente local.

### Frontend — `web/.env`

| Variável                   | Uso                                        |
| -------------------------- | ------------------------------------------ |
| `VITE_API_URL`             | URL da API, padrão `http://localhost:3333` |
| `VITE_DEMO_MODE`           | exibe os atalhos de demonstração           |
| `VITE_DEMO_USER_EMAIL`     | e-mail público preenchido pelo atalho      |
| `VITE_DEMO_USER_PASSWORD`  | senha pública preenchida pelo atalho       |
| `VITE_DEMO_ADMIN_EMAIL`    | e-mail público preenchido pelo atalho      |
| `VITE_DEMO_ADMIN_PASSWORD` | senha pública preenchida pelo atalho       |

Variáveis `VITE_*` fazem parte do bundle do navegador e nunca devem conter segredos reais.

## Modo demonstrativo

O seed cria:

- `Cliente Demo`;
- `Administrador Demo`;
- uma proposta aguardando revisão;
- um empréstimo ativo;
- seis parcelas pendentes.

No `.env` do backend:

```ini
DEMO_MODE=true
DEMO_USER_EMAIL=cliente@loanflow.demo
DEMO_USER_PASSWORD=ClienteDemo123
DEMO_ADMIN_EMAIL=admin@loanflow.demo
DEMO_ADMIN_PASSWORD=AdminDemo123
```

No `web/.env`:

```ini
VITE_DEMO_MODE=true
VITE_DEMO_USER_EMAIL=cliente@loanflow.demo
VITE_DEMO_USER_PASSWORD=ClienteDemo123
VITE_DEMO_ADMIN_EMAIL=admin@loanflow.demo
VITE_DEMO_ADMIN_PASSWORD=AdminDemo123
```

Depois que o schema existir:

```bash
npm run db:seed
```

Credenciais:

```text
Cliente
cliente@loanflow.demo
ClienteDemo123

Administrador
admin@loanflow.demo
AdminDemo123
```

O seed é idempotente: pode ser repetido sem duplicar as contas, empréstimos ou parcelas fixas. Decisões e pagamentos já realizados na demonstração são preservados.

Não habilite o modo demo em ambientes com dados reais.

## Scripts

### Raiz

| Comando                             | Descrição                                                |
| ----------------------------------- | -------------------------------------------------------- |
| `npm run dev`                       | inicia a API com reload                                  |
| `npm run build`                     | compila o backend                                        |
| `npm start`                         | executa o backend compilado                              |
| `npm test`                          | executa os testes automatizados do backend               |
| `npm run db:up`                     | inicia o PostgreSQL local                                |
| `npm run db:down`                   | encerra o Compose local                                  |
| `npm run db:migrate -- --name nome` | cria e aplica uma migration de desenvolvimento           |
| `npm run db:deploy`                 | aplica migrations pendentes sem apagar dados             |
| `npm run db:create`                 | alias compatível de `db:deploy`                          |
| `npm run db:status`                 | mostra o estado das migrations                           |
| `npm run db:validate`               | valida o Prisma Schema                                   |
| `npm run db:reset`                  | reset destrutivo protegido, somente para desenvolvimento |
| `npm run db:seed`                   | provisiona os dados demonstrativos                       |
| `npm run test:integration`          | testa o ciclo completo em um PostgreSQL descartável      |
| `npm run test:e2e`                  | executa o Cypress headless                               |
| `npm run cy:open`                   | abre o Cypress interativo                                |

### Frontend

```bash
cd web
npm run dev
npm run build
npm run preview
```

## Testes

Backend:

```bash
npm test
npm run build
npm run db:validate
```

Frontend:

```bash
npm --prefix web run build
```

Interface completa:

```bash
env -u ELECTRON_RUN_AS_NODE npm run test:e2e
```

O script E2E reserva `127.0.0.1:5173` com porta estrita. Se ela estiver ocupada, a execução falha claramente em vez de testar outro servidor.

Os testes Cypress interceptam as respostas da API. Eles validam cadastro, autenticação, guards, responsividade, simulação, solicitação, pagamento e revisão administrativa de maneira determinística, mas não substituem testes de integração entre Fastify e PostgreSQL.

### Integração com PostgreSQL

`test:integration` executa cadastro, login, simulação, aprovação automática, pagamento idempotente, listagem administrativa, aprovação e rejeição contra um banco real.

Por segurança, o comando aceita somente um `DATABASE_URL` cujo nome do banco termine em `_test`. O conteúdo desse banco é truncado no início da execução.

Exemplo com um banco descartável já criado:

```bash
DATABASE_URL=postgresql://user:password@localhost:5432/loanflow_test npm run db:deploy
DATABASE_URL=postgresql://user:password@localhost:5432/loanflow_test \
JWT_SECRET=integration-only-secret \
npm run test:integration
```

## Integração contínua

O workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) é executado em pushes para `main`, pull requests direcionados a `main` e manualmente por `workflow_dispatch`.

Os jobs são independentes e executam em paralelo:

| Job                      | Verificações                                                       |
| ------------------------ | ------------------------------------------------------------------ |
| `Backend`                | instalação limpa, Prisma Schema, TypeScript, 44 testes e auditoria |
| `Frontend`               | instalação limpa, build Vue e auditoria                            |
| `PostgreSQL integration` | PostgreSQL 16, migrations, status e ciclo real da API              |
| `Cypress E2E`            | aplicação Vite em porta estrita e 24 cenários de interface         |

O workflow usa Node.js 24, permissões somente de leitura, actions fixadas por commit SHA e cancelamento automático de execuções antigas da mesma branch ou pull request.

## Garantias implementadas no backend

- SQL parametrizado;
- senhas armazenadas com bcrypt;
- cadastro público sempre persistido como `user`;
- verificação de propriedade antes de expor empréstimos e parcelas;
- validação runtime de bodies, parâmetros e filtros;
- contrato OpenAPI gerado a partir dos schemas usados pelo Fastify;
- limites de valor e quantidade de parcelas;
- decisões administrativas atômicas;
- pagamentos idempotentes por parcela;
- transações para operações financeiras compostas;
- distribuição de centavos para que parcelas somem exatamente o total;
- datas mensais ajustadas ao último dia válido de cada mês.

## Rotas da API

| Método  | Rota                       | Descrição                 |
| ------- | -------------------------- | ------------------------- |
| `GET`   | `/`                        | saúde da API              |
| `POST`  | `/users`                   | cadastro de cliente       |
| `POST`  | `/auth/login`              | autenticação              |
| `GET`   | `/me`                      | perfil autenticado        |
| `POST`  | `/loans/simulate`          | simulação e decisão       |
| `POST`  | `/loans`                   | solicitação de empréstimo |
| `GET`   | `/loans/my`                | empréstimos do cliente    |
| `GET`   | `/loans/:id`               | detalhe e parcelas        |
| `POST`  | `/installments/:id/pay`    | pagamento demonstrativo   |
| `GET`   | `/admin/loans`             | fila administrativa       |
| `GET`   | `/admin/loans/:id`         | detalhe administrativo    |
| `PATCH` | `/admin/loans/:id/approve` | aprovação manual          |
| `PATCH` | `/admin/loans/:id/reject`  | rejeição manual           |

## Rotas do frontend

| Rota               | Acesso              |
| ------------------ | ------------------- |
| `/login`           | público             |
| `/register`        | público             |
| `/app`             | cliente autenticado |
| `/app/simulate`    | cliente autenticado |
| `/app/loans`       | cliente autenticado |
| `/app/loans/:id`   | cliente autenticado |
| `/admin`           | administrador       |
| `/admin/loans`     | administrador       |
| `/admin/loans/:id` | administrador       |

## Limites do projeto

- score e renda são valores simulados informados no cadastro;
- pagamentos não movimentam dinheiro;
- não há integração com bureaus de crédito, antifraude ou instituição financeira;
- JWT usa uma estratégia simples sem refresh token ou revogação central;
- o frontend guarda a sessão no armazenamento local;
- o Cypress usa contratos HTTP simulados;
- migrations de produção são aplicadas de forma incremental com `prisma migrate deploy`;
- o reset do banco continua sendo uma ferramenta exclusiva de desenvolvimento.

Antes de uso real seriam necessários, entre outros pontos, gestão de segredos, cookies seguros ou estratégia equivalente, refresh/revogação de sessão, rate limiting, auditoria, observabilidade, migrações, LGPD, integração financeira e testes de carga e integração.

## Solução de problemas

### `EADDRINUSE` na porta 3333

Já existe um processo usando a porta da API:

```bash
lsof -nP -iTCP:3333 -sTCP:LISTEN
```

Encerre a instância anterior ou execute:

```bash
PORT=3334 npm run dev
```

Nesse caso, atualize `VITE_API_URL` no `web/.env`.

### Cypress em terminal Electron

Se o terminal herdou `ELECTRON_RUN_AS_NODE=1`:

```bash
env -u ELECTRON_RUN_AS_NODE npm run test:e2e
```

### Erros `EBADF` ou `EPERM` no Windows

Evite diretórios sincronizados com nuvem. Use, por exemplo, `C:\Dev\LoanFlow`.

## Documentação adicional

As decisões de interface, responsividade e acessibilidade estão em [docs/frontend-redesign.md](docs/frontend-redesign.md).

## Status

MVP educacional em desenvolvimento, voltado à demonstração de arquitetura backend, regras de negócio, autenticação e experiência Vue.
