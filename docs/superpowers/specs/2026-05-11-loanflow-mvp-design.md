# LoanFlow MVP Design

## Overview

LoanFlow is a portfolio-focused mini fintech application for loan simulation, loan requests, installment tracking, and administrative loan review.

The project expands the current Fastify API into a full stack application with a Vue.js frontend. The goal is to show a realistic product flow without adding external financial integrations, real credit bureaus, or payment gateways.

## Product Direction

The application has two experiences:

- User area: modern fintech-style interface focused on simulation, request status, credit overview, and installments.
- Admin area: operational dashboard focused on reviewing requests, approving or rejecting loans, and tracking portfolio status.

The visual direction is balanced: polished and approachable for users, denser and more data-oriented for admins.

## Users and Roles

### Regular user

A regular user can:

- Create an account with profile and credit-analysis fields.
- Log in.
- Simulate a loan.
- Request a loan.
- View personal loans.
- View loan installments.
- Register fake installment payments for demo purposes.

### Admin user

An admin can:

- Log in.
- View loan portfolio metrics.
- List loan requests.
- Review pending requests.
- Approve or reject loans.
- View loan details and installments.

## Backend Architecture

The backend remains based on:

- Fastify
- TypeScript
- PostgreSQL
- JWT authentication
- bcrypt password hashing
- postgres.js database driver

Recommended structure:

```text
api/
  src/
    modules/
      auth/
      users/
      loans/
      installments/
      payments/
    database/
    shared/
```

The existing API can be evolved incrementally instead of rewritten all at once. Current auth and loan creation logic should be preserved where useful, then moved into clearer module boundaries.

## Frontend Architecture

The frontend will use:

- Vue 3
- Vite
- TypeScript
- Vue Router
- Pinia
- Axios or a typed fetch wrapper

Recommended structure:

```text
web/
  src/
    pages/
      Login.vue
      Register.vue
      user/
        UserDashboard.vue
        LoanSimulation.vue
        MyLoans.vue
        LoanDetails.vue
      admin/
        AdminDashboard.vue
        LoanRequests.vue
        LoanReview.vue
    components/
      AppShell.vue
      StatusBadge.vue
      LoanCard.vue
      InstallmentTable.vue
    services/
      api.ts
      auth-service.ts
      loan-service.ts
    stores/
      auth-store.ts
    router/
      index.ts
```

## Core Data Model

### users

Fields:

- id
- name
- email
- password_hash
- cpf
- monthly_income
- credit_score
- role: `user` or `admin`
- created_at

### loans

Fields:

- id
- user_id
- amount
- interest_rate
- installments
- installment_value
- total_payable
- status
- decision_reason
- reviewed_by
- reviewed_at
- created_at
- updated_at

Loan statuses:

- `pending_review`
- `auto_approved`
- `approved`
- `rejected`
- `active`
- `paid`

### loan_installments

Fields:

- id
- loan_id
- installment_number
- due_date
- amount
- status
- paid_at
- created_at

Installment statuses:

- `pending`
- `paid`
- `overdue`

### payments

Fields:

- id
- installment_id
- amount
- paid_at
- created_at

Payments are fake/demo payments for portfolio purposes. The MVP does not integrate with any payment gateway.

## Hybrid Approval Rule

A loan is automatically approved when all of these conditions are true:

- Requested amount is less than or equal to R$ 5,000.
- User credit score is greater than or equal to 650.
- Monthly installment is less than or equal to 30% of monthly income.

If any condition fails, the loan status becomes `pending_review` and an admin must approve or reject it.

Rejected or pending loans should not generate active payable installments. Approved and auto-approved loans generate installments.

## API Endpoints

### Authentication and users

- `POST /users`
  - Creates a user with name, email, password, CPF, monthly income, and credit score.

- `POST /auth/login`
  - Authenticates the user and returns a JWT.

- `GET /me`
  - Returns the authenticated user's profile.

### User loan flow

- `POST /loans/simulate`
  - Returns calculated interest, installment value, total payable, and preliminary approval result.

- `POST /loans`
  - Creates a loan request and applies the hybrid approval rule.

- `GET /loans/my`
  - Lists loans belonging to the authenticated user.

- `GET /loans/:id`
  - Returns loan details and installments, scoped to the owner unless requester is admin.

- `POST /installments/:id/pay`
  - Registers a fake payment for an installment.

### Admin flow

- `GET /admin/loans`
  - Lists loans with filtering by status.

- `GET /admin/loans/:id`
  - Returns full loan detail for review.

- `PATCH /admin/loans/:id/approve`
  - Approves a pending loan and generates installments.

- `PATCH /admin/loans/:id/reject`
  - Rejects a pending loan with a reason.

## Frontend Screens

### Public screens

- Login
- Register

### User screens

- Dashboard
  - Credit summary
  - Next installment
  - Recent loan statuses
  - CTA to simulate a loan

- Loan simulation
  - Amount input
  - Installments input
  - Result card with installment value, total payable, and likely decision

- My loans
  - Loan cards or table grouped by status

- Loan details
  - Loan summary
  - Installment table
  - Pay installment action for demo payments

### Admin screens

- Admin dashboard
  - Pending request count
  - Approved loan count
  - Rejected loan count
  - High-risk request count

- Loan requests
  - Filterable table by status
  - Main fields: client, amount, score, income, status, created date

- Loan review
  - User profile
  - Requested loan terms
  - Risk indicators
  - Approve/reject actions

## Error Handling

The API should standardize error responses:

```json
{
  "message": "Human readable error",
  "code": "ERROR_CODE"
}
```

Expected error categories:

- Authentication failures
- Missing or invalid fields
- Resource not found
- Forbidden access
- Business rule violations
- Unexpected server errors

## Validation

The MVP should add explicit request validation for:

- User registration fields
- Login fields
- Loan simulation fields
- Loan request fields
- Admin approval/rejection actions

Validation can be implemented using Fastify schemas or a library such as Zod. The preferred direction is one consistent validation approach across the API.

## Testing Scope

Minimum useful tests for the MVP:

- Hybrid approval rule tests
- Loan installment generation tests
- Auth login failure/success tests
- Protected route access tests

Full end-to-end tests are out of scope for the first MVP, but the architecture should not prevent adding them later.

## Out of Scope

The MVP will not include:

- Real payment gateway
- Real credit bureau integration
- Real CPF verification
- Email sending
- Password recovery
- Multi-tenant organizations
- Complex amortization systems
- Production deployment automation

## Portfolio Presentation

Before publishing to GitHub, the project should include:

- Professional README
- Screenshots or GIFs of the frontend
- `.env.example`
- Clear setup instructions
- API route documentation
- Seed/demo user instructions
- Repository description and topics

Recommended repository description:

`Mini fintech full stack for loan simulation, hybrid approval, installment tracking, and admin review built with Fastify, PostgreSQL, Vue 3, and TypeScript.`

Recommended topics:

- vue
- typescript
- fastify
- postgresql
- fintech
- loan-management
- jwt-auth
- fullstack
