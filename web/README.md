# LoanFlow Web

Frontend Vue 3 + TypeScript do LoanFlow.

## Executar

A API deve estar disponível em `http://localhost:3333`. Na raiz do projeto, aplique antes as migrations do backend com `npm run db:deploy`.

```bash
cp .env.example .env
npm install
npm run dev
```

Abra `http://localhost:5173`.

O arquivo `.env.example` mantém os atalhos demonstrativos desabilitados. Para usá-los, configure `VITE_DEMO_MODE=true` e mantenha as credenciais `VITE_DEMO_*` iguais às usadas pelo seed do backend.

## Scripts

```bash
npm run dev
npm run build
npm run preview
```

Os testes Cypress são executados a partir da raiz:

```bash
env -u ELECTRON_RUN_AS_NODE npm run test:e2e
```

Eles usam respostas HTTP interceptadas e validam a interface; não substituem testes de integração com o backend e o PostgreSQL.

As decisões de design, responsividade e acessibilidade estão em [docs/frontend-redesign.md](../docs/frontend-redesign.md).
