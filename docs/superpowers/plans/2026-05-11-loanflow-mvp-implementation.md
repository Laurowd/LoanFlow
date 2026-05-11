# LoanFlow MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build LoanFlow as a full stack mini fintech MVP with a Fastify/PostgreSQL API and Vue 3 frontend for loan simulation, hybrid approval, installment tracking, and admin review.

**Architecture:** Keep the current Fastify API and evolve it incrementally into clearer domain modules. Add a Vue 3/Vite frontend under `web/` that consumes the API through typed services and separates user-facing fintech screens from admin operational screens. Use a simple monorepo layout with `api/` for backend and `web/` for frontend, but perform the migration carefully so the existing API remains understandable.

**Tech Stack:** Fastify, TypeScript, PostgreSQL, postgres.js, JWT, bcrypt, Vue 3, Vite, Vue Router, Pinia, CSS/Tailwind-style utility organization if chosen during implementation.

---

## File Structure

### Repository and docs

- Modify: `.gitignore` to include `.env`, `node_modules`, `dist`, `.superpowers`, and frontend build artifacts.
- Create: `.env.example` with safe API environment variables.
- Modify: `README.md` into a portfolio-ready overview.
- Keep: `docs/superpowers/specs/2026-05-11-loanflow-mvp-design.md` as the approved product spec.
- Create/keep: `docs/superpowers/plans/2026-05-11-loanflow-mvp-implementation.md` as this plan.

### Backend files

Existing backend files may stay at the repo root during the first implementation pass. If moving into `api/` would create too much churn, defer the physical move and instead improve boundaries inside `src/`.

- Modify: `package.json` with useful scripts, keywords, author, and test script.
- Modify: `tsconfig.json` only if needed for clean build output.
- Modify: `src/server.ts` to register all routes and configure CORS if the frontend needs it.
- Modify: `src/scripts/create-table.ts` to create the expanded schema.
- Modify: `src/types/fastify.d.ts` to include authenticated user role.
- Create: `src/shared/errors.ts` for standardized error helpers.
- Create: `src/shared/validation.ts` for shared validation helpers if Fastify schemas are not enough.
- Create: `src/services/approval-service.ts` for the hybrid loan approval rule.
- Modify: `src/services/auth-service.ts` to return user role and validate JWT assumptions.
- Create: `src/services/user-service.ts` for user registration and profile retrieval.
- Modify: `src/services/loan-service.ts` to support simulation, creation, listing, details, admin approval, and rejection.
- Create: `src/services/payment-service.ts` for fake installment payments.
- Create: `src/repositories/user-repository.ts`.
- Modify: `src/repositories/loan-repository.ts`.
- Create: `src/repositories/payment-repository.ts`.
- Create: `src/controllers/user-controller.ts`.
- Modify: `src/controllers/auth-controller.ts`.
- Modify: `src/controllers/loan-controller.ts`.
- Create: `src/controllers/admin-loan-controller.ts`.
- Create: `src/controllers/payment-controller.ts`.
- Create: `src/routes/user-routes.ts`.
- Modify: `src/routes/auth-routes.ts`.
- Modify: `src/routes/loan-routes.ts`.
- Create: `src/routes/admin-loan-routes.ts`.
- Create: `src/routes/payment-routes.ts`.
- Modify: `src/middlewares/auth-middleware.ts` to attach `{ userId, role }`.
- Create: `src/middlewares/admin-middleware.ts`.

### Frontend files

- Create: `web/package.json`.
- Create: `web/index.html`.
- Create: `web/vite.config.ts`.
- Create: `web/tsconfig.json`.
- Create: `web/src/main.ts`.
- Create: `web/src/App.vue`.
- Create: `web/src/router/index.ts`.
- Create: `web/src/stores/auth-store.ts`.
- Create: `web/src/services/api.ts`.
- Create: `web/src/services/auth-service.ts`.
- Create: `web/src/services/loan-service.ts`.
- Create: `web/src/components/AppShell.vue`.
- Create: `web/src/components/StatusBadge.vue`.
- Create: `web/src/components/LoanCard.vue`.
- Create: `web/src/components/InstallmentTable.vue`.
- Create: `web/src/pages/Login.vue`.
- Create: `web/src/pages/Register.vue`.
- Create: `web/src/pages/user/UserDashboard.vue`.
- Create: `web/src/pages/user/LoanSimulation.vue`.
- Create: `web/src/pages/user/MyLoans.vue`.
- Create: `web/src/pages/user/LoanDetails.vue`.
- Create: `web/src/pages/admin/AdminDashboard.vue`.
- Create: `web/src/pages/admin/LoanRequests.vue`.
- Create: `web/src/pages/admin/LoanReview.vue`.
- Create: `web/src/styles/main.css`.

---

## Task 1: Initialize Git Repository and Remote

**Files:**
- Modify: `.gitignore`
- Create: `.env.example`
- Modify: `README.md`

- [ ] **Step 1: Check current project state**

Run:

```powershell
git status --short
```

Expected: if the repository is not initialized, Git prints `fatal: not a git repository`. That is acceptable for this task.

- [ ] **Step 2: Initialize Git if needed**

Run:

```powershell
git init
```

Expected: repository initialized in the project folder.

- [ ] **Step 3: Set default branch to main**

Run:

```powershell
git branch -M main
```

Expected: branch is now `main`.

- [ ] **Step 4: Add GitHub remote**

Run:

```powershell
git remote add origin https://github.com/Laurowd/Loan-Management-API.git
```

If origin already exists, run:

```powershell
git remote set-url origin https://github.com/Laurowd/Loan-Management-API.git
```

Expected: `git remote -v` shows the GitHub URL for fetch and push.

- [ ] **Step 5: Replace `.gitignore` content**

Write `.gitignore` exactly as:

```gitignore
.env
node_modules
dist
coverage
.superpowers
web/node_modules
web/dist
```

- [ ] **Step 6: Create `.env.example`**

Write `.env.example` exactly as:

```ini
DATABASE_URL="postgresql://user:password@localhost:5432/loanflow"
JWT_SECRET="change-me-in-development"
PORT=3333
```

- [ ] **Step 7: Replace README with project overview**

Write `README.md` with:

```markdown
# Loan Management API

Mini fintech full stack for loan simulation, hybrid approval, installment tracking, and admin review.

The project started as a small Fastify API and is being expanded into a portfolio-ready full stack application with a Vue.js frontend.

## Stack

- Fastify
- TypeScript
- PostgreSQL
- JWT
- Vue 3
- Vite
- Pinia

## Features planned for the MVP

- User registration and login
- Loan simulation
- Hybrid loan approval rule
- User loan dashboard
- Installment tracking
- Fake installment payments for demo purposes
- Admin loan review dashboard

## Project status

In development.
```

- [ ] **Step 8: Commit repository setup**

Run:

```powershell
git add .gitignore .env.example README.md docs/superpowers/specs docs/superpowers/plans
git commit -m "chore: initialize loanflow repository"
```

Expected: first commit created without adding `.env` or `node_modules`.

---

## Task 2: Improve Backend Project Metadata and Build Baseline

**Files:**
- Modify: `package.json`
- Modify: `tsconfig.json` only if build output is misconfigured

- [ ] **Step 1: Update `package.json` metadata and scripts**

Set these fields in `package.json`:

```json
{
  "name": "loan-management-api",
  "version": "1.0.0",
  "type": "module",
  "description": "Mini fintech API for loan simulation, hybrid approval, installment tracking, and admin review.",
  "main": "dist/server.js",
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc",
    "start": "node dist/server.js",
    "db:create": "tsx src/scripts/create-table.ts",
    "test": "echo \"No automated tests configured yet\""
  },
  "keywords": [
    "fastify",
    "typescript",
    "postgresql",
    "fintech",
    "loan-management",
    "jwt-auth"
  ],
  "author": "Lauro",
  "license": "ISC"
}
```

Keep the existing `dependencies` and `devDependencies` blocks.

- [ ] **Step 2: Run TypeScript build**

Run:

```powershell
npm run build
```

Expected: build should either pass or expose existing TypeScript issues to fix before expanding behavior.

- [ ] **Step 3: Commit metadata/build baseline**

Run:

```powershell
git add package.json package-lock.json tsconfig.json
git commit -m "chore: update backend project metadata"
```

---

## Task 3: Expand Database Schema

**Files:**
- Modify: `src/scripts/create-table.ts`

- [ ] **Step 1: Replace table creation script with MVP schema**

Update `src/scripts/create-table.ts` to create:

- `users` with `cpf`, `monthly_income`, `credit_score`, and `role`.
- `loans` with `installment_value`, `decision_reason`, `reviewed_by`, and `reviewed_at`.
- `loan_installments` with `paid_at`.
- `payments`.
- enum statuses matching the design spec.

Use the existing destructive reset behavior only for development.

- [ ] **Step 2: Add safe console warning**

At the top of `createTables`, print:

```ts
console.log('Resetting development database schema...')
```

- [ ] **Step 3: Run build**

Run:

```powershell
npm run build
```

Expected: TypeScript build passes.

- [ ] **Step 4: Commit schema expansion**

Run:

```powershell
git add src/scripts/create-table.ts
git commit -m "feat: expand loanflow database schema"
```

---

## Task 4: Add User Registration and Auth Profile Flow

**Files:**
- Create: `src/repositories/user-repository.ts`
- Create: `src/services/user-service.ts`
- Create: `src/controllers/user-controller.ts`
- Create: `src/routes/user-routes.ts`
- Modify: `src/services/auth-service.ts`
- Modify: `src/controllers/auth-controller.ts`
- Modify: `src/routes/auth-routes.ts`
- Modify: `src/middlewares/auth-middleware.ts`
- Modify: `src/types/fastify.d.ts`
- Modify: `src/server.ts`

- [ ] **Step 1: Extend Fastify request user type**

Update `src/types/fastify.d.ts`:

```ts
import 'fastify';

declare module 'fastify' {
  interface FastifyRequest {
    user: {
      userId: string;
      role: 'user' | 'admin';
    };
  }
}
```

- [ ] **Step 2: Update auth middleware to include role**

JWT payload should be verified as:

```ts
const decoded = jwt.verify(token, secret) as unknown as {
  userId: string;
  role: 'user' | 'admin';
};
request.user = { userId: decoded.userId, role: decoded.role };
```

- [ ] **Step 3: Create user repository**

Create `src/repositories/user-repository.ts` with methods:

- `create(data)` inserts a user.
- `findByEmail(email)` returns one user.
- `findById(id)` returns one user without password hash.

- [ ] **Step 4: Create user service**

Create `src/services/user-service.ts` with:

- password hashing using bcrypt.
- duplicate email detection.
- `createUser`.
- `getProfile`.

- [ ] **Step 5: Create user controller and route**

Create:

- `POST /users`
- `GET /me` protected by `authMiddleware`

- [ ] **Step 6: Update auth service token payload**

Update login token payload to include:

```ts
{ userId: user.id, role: user.role }
```

Return:

```ts
{
  token,
  user: {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role
  }
}
```

- [ ] **Step 7: Register user routes in server**

Update `src/server.ts` to register `userRoutes`.

- [ ] **Step 8: Run build**

Run:

```powershell
npm run build
```

Expected: build passes.

- [ ] **Step 9: Commit user/auth flow**

Run:

```powershell
git add src
git commit -m "feat: add user registration and profile flow"
```

---

## Task 5: Add Hybrid Loan Simulation and Request Flow

**Files:**
- Create: `src/services/approval-service.ts`
- Modify: `src/services/loan-service.ts`
- Modify: `src/repositories/loan-repository.ts`
- Modify: `src/controllers/loan-controller.ts`
- Modify: `src/routes/loan-routes.ts`

- [ ] **Step 1: Create approval service**

Create `src/services/approval-service.ts` with:

```ts
export interface ApprovalInput {
  amount: number;
  installmentValue: number;
  monthlyIncome: number;
  creditScore: number;
}

export function evaluateLoanApproval(input: ApprovalInput) {
  const maxAutoApprovalAmount = 5000;
  const minimumScore = 650;
  const maxIncomeCommitment = 0.3;

  const incomeCommitment = input.installmentValue / input.monthlyIncome;
  const approved =
    input.amount <= maxAutoApprovalAmount &&
    input.creditScore >= minimumScore &&
    incomeCommitment <= maxIncomeCommitment;

  return {
    approved,
    status: approved ? 'auto_approved' : 'pending_review',
    reason: approved
      ? 'Loan matched automatic approval criteria.'
      : 'Loan requires manual admin review.',
    incomeCommitment
  } as const;
}
```

- [ ] **Step 2: Add simulation service method**

Add `simulateLoan({ amount, installments, userId })` to calculate:

- interest rate: 5%
- total payable
- installment value
- approval result

- [ ] **Step 3: Update loan creation**

`createLoan` should use the same simulation logic and set loan status to `auto_approved` or `pending_review`.

- [ ] **Step 4: Generate installments only when approved**

If status is `auto_approved`, generate installments immediately.

If status is `pending_review`, do not generate installments yet.

- [ ] **Step 5: Add user loan routes**

Add:

- `POST /loans/simulate`
- `POST /loans`
- `GET /loans/my`
- `GET /loans/:id`

All are protected by `authMiddleware`.

- [ ] **Step 6: Run build**

Run:

```powershell
npm run build
```

Expected: build passes.

- [ ] **Step 7: Commit loan simulation/request flow**

Run:

```powershell
git add src
git commit -m "feat: add hybrid loan request flow"
```

---

## Task 6: Add Admin Review Flow

**Files:**
- Create: `src/middlewares/admin-middleware.ts`
- Create: `src/controllers/admin-loan-controller.ts`
- Create: `src/routes/admin-loan-routes.ts`
- Modify: `src/services/loan-service.ts`
- Modify: `src/repositories/loan-repository.ts`
- Modify: `src/server.ts`

- [ ] **Step 1: Add admin middleware**

Create middleware that returns 403 unless:

```ts
request.user.role === 'admin'
```

- [ ] **Step 2: Add admin repository methods**

Add methods to `LoanRepository`:

- `findAll(status?: string)`
- `approve(id, reviewedBy)`
- `reject(id, reviewedBy, reason)`

- [ ] **Step 3: Add service methods**

Add methods to `LoanService`:

- `listLoansForAdmin(status?: string)`
- `approveLoan(id, adminId)`
- `rejectLoan(id, adminId, reason)`

Approving should generate installments if they do not already exist.

- [ ] **Step 4: Add admin routes**

Add:

- `GET /admin/loans`
- `GET /admin/loans/:id`
- `PATCH /admin/loans/:id/approve`
- `PATCH /admin/loans/:id/reject`

Use both `authMiddleware` and `adminMiddleware`.

- [ ] **Step 5: Run build**

Run:

```powershell
npm run build
```

Expected: build passes.

- [ ] **Step 6: Commit admin flow**

Run:

```powershell
git add src
git commit -m "feat: add admin loan review flow"
```

---

## Task 7: Add Fake Payment Flow

**Files:**
- Create: `src/repositories/payment-repository.ts`
- Create: `src/services/payment-service.ts`
- Create: `src/controllers/payment-controller.ts`
- Create: `src/routes/payment-routes.ts`
- Modify: `src/repositories/loan-repository.ts`
- Modify: `src/server.ts`

- [ ] **Step 1: Create payment repository**

Add method `payInstallment({ installmentId, userId })` that:

- verifies the installment belongs to one of the authenticated user's loans.
- inserts a payment.
- marks the installment as `paid`.

- [ ] **Step 2: Create payment service/controller/route**

Add protected route:

```http
POST /installments/:id/pay
```

- [ ] **Step 3: Update loan status when all installments are paid**

After payment, if every installment is paid, update loan status to `paid`.

- [ ] **Step 4: Run build**

Run:

```powershell
npm run build
```

Expected: build passes.

- [ ] **Step 5: Commit payment flow**

Run:

```powershell
git add src
git commit -m "feat: add installment payment flow"
```

---

## Task 8: Scaffold Vue Frontend

**Files:**
- Create: `web/` files listed in the file structure section.

- [ ] **Step 1: Create Vite Vue project under `web/`**

Run:

```powershell
npm create vite@latest web -- --template vue-ts
```

Expected: Vue 3 + TypeScript project created.

- [ ] **Step 2: Install frontend dependencies**

Run:

```powershell
cd web
npm install
npm install vue-router pinia axios
```

Expected: dependencies installed and `web/package-lock.json` updated.

- [ ] **Step 3: Create base app shell**

Create `web/src/components/AppShell.vue` with a layout containing:

- sidebar/nav
- main content slot
- user/admin mode-aware links

- [ ] **Step 4: Configure router**

Create routes for:

- `/login`
- `/register`
- `/app`
- `/app/simulate`
- `/app/loans`
- `/app/loans/:id`
- `/admin`
- `/admin/loans`
- `/admin/loans/:id`

- [ ] **Step 5: Add auth store**

Pinia store should hold:

- token
- user
- login
- logout
- restore from localStorage

- [ ] **Step 6: Run frontend build**

Run:

```powershell
npm run build
```

Expected: frontend build passes.

- [ ] **Step 7: Commit frontend scaffold**

Run from repository root:

```powershell
git add web
git commit -m "feat: scaffold vue frontend"
```

---

## Task 9: Implement Vue User Screens

**Files:**
- Create/modify: `web/src/pages/Login.vue`
- Create/modify: `web/src/pages/Register.vue`
- Create/modify: `web/src/pages/user/UserDashboard.vue`
- Create/modify: `web/src/pages/user/LoanSimulation.vue`
- Create/modify: `web/src/pages/user/MyLoans.vue`
- Create/modify: `web/src/pages/user/LoanDetails.vue`
- Create/modify: `web/src/services/auth-service.ts`
- Create/modify: `web/src/services/loan-service.ts`

- [ ] **Step 1: Implement auth service**

Expose functions:

- `login(email, password)`
- `register(payload)`
- `getMe()`

- [ ] **Step 2: Implement loan service**

Expose functions:

- `simulateLoan(payload)`
- `requestLoan(payload)`
- `getMyLoans()`
- `getLoan(id)`
- `payInstallment(id)`

- [ ] **Step 3: Implement login/register screens**

Forms should call services and redirect users based on role.

- [ ] **Step 4: Implement user dashboard**

Show:

- available credit estimate
- next installment
- recent loans
- CTA to simulation

- [ ] **Step 5: Implement simulation screen**

Form inputs:

- amount
- installments

Result card shows:

- total payable
- installment value
- automatic approval or pending review

- [ ] **Step 6: Implement my loans and loan details**

Use cards/table and status badges.

- [ ] **Step 7: Run frontend build**

Run:

```powershell
cd web
npm run build
```

Expected: build passes.

- [ ] **Step 8: Commit user frontend**

Run from repository root:

```powershell
git add web
git commit -m "feat: add user loan frontend"
```

---

## Task 10: Implement Vue Admin Screens

**Files:**
- Create/modify: `web/src/pages/admin/AdminDashboard.vue`
- Create/modify: `web/src/pages/admin/LoanRequests.vue`
- Create/modify: `web/src/pages/admin/LoanReview.vue`
- Modify: `web/src/services/loan-service.ts`

- [ ] **Step 1: Add admin service methods**

Expose functions:

- `getAdminLoans(status?)`
- `getAdminLoan(id)`
- `approveLoan(id)`
- `rejectLoan(id, reason)`

- [ ] **Step 2: Implement admin dashboard**

Show metrics:

- pending requests
- approved loans
- rejected loans
- high-risk requests

- [ ] **Step 3: Implement loan requests table**

Fields:

- client
- amount
- score
- income
- status
- created date
- action link

- [ ] **Step 4: Implement loan review page**

Show:

- user profile
- loan terms
- risk indicators
- approve/reject buttons
- rejection reason input

- [ ] **Step 5: Run frontend build**

Run:

```powershell
cd web
npm run build
```

Expected: build passes.

- [ ] **Step 6: Commit admin frontend**

Run from repository root:

```powershell
git add web
git commit -m "feat: add admin loan frontend"
```

---

## Task 11: Portfolio Polish and Publish

**Files:**
- Modify: `README.md`
- Modify: `.env.example`
- Optional create: `docs/api.md`

- [ ] **Step 1: Expand README**

README should include:

- project description
- features
- stack
- screenshots section with real images added after the frontend is running
- setup instructions
- API routes summary
- frontend routes summary
- demo flow

- [ ] **Step 2: Add API documentation**

Either add route summary to README or create `docs/api.md`.

- [ ] **Step 3: Verify backend build**

Run:

```powershell
npm run build
```

Expected: backend build passes.

- [ ] **Step 4: Verify frontend build**

Run:

```powershell
cd web
npm run build
```

Expected: frontend build passes.

- [ ] **Step 5: Push to GitHub**

Run from repository root:

```powershell
git push -u origin main
```

Expected: repository is published to `https://github.com/Laurowd/Loan-Management-API`.

- [ ] **Step 6: Update GitHub metadata**

Set repository description:

```text
Mini fintech full stack for loan simulation, hybrid approval, installment tracking, and admin review built with Fastify, PostgreSQL, Vue 3, and TypeScript.
```

Set topics:

```text
vue, typescript, fastify, postgresql, fintech, loan-management, jwt-auth, fullstack
```

---

## Self-Review

Spec coverage:

- User auth and registration: Tasks 3-4.
- Hybrid approval rule: Task 5.
- User loan tracking: Tasks 5 and 9.
- Admin review: Tasks 6 and 10.
- Fake payments: Task 7.
- Vue frontend: Tasks 8-10.
- Portfolio readiness: Tasks 1 and 11.

No incomplete plan tasks remain. Implementation tasks are intentionally scoped so each commit creates one coherent layer of behavior.

