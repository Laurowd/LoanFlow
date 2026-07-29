CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE "user_role" AS ENUM ('user', 'admin');
CREATE TYPE "loan_status" AS ENUM (
  'pending_review',
  'auto_approved',
  'approved',
  'rejected',
  'active',
  'paid'
);
CREATE TYPE "installment_status" AS ENUM ('pending', 'paid', 'overdue');

CREATE TABLE "users" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" VARCHAR(100) NOT NULL,
  "email" VARCHAR(150) NOT NULL,
  "password_hash" VARCHAR(255) NOT NULL,
  "cpf" VARCHAR(14) NOT NULL,
  "monthly_income" DECIMAL(12,2) NOT NULL,
  "credit_score" INTEGER NOT NULL,
  "role" "user_role" NOT NULL DEFAULT 'user',
  "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "loans" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "interest_rate" DECIMAL(5,2) NOT NULL,
  "installments" INTEGER NOT NULL,
  "installment_value" DECIMAL(12,2) NOT NULL,
  "total_payable" DECIMAL(12,2) NOT NULL,
  "status" "loan_status" NOT NULL DEFAULT 'pending_review',
  "decision_reason" TEXT,
  "reviewed_by" UUID,
  "reviewed_at" TIMESTAMP(6),
  "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "loans_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "loan_installments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "loan_id" UUID NOT NULL,
  "installment_number" INTEGER NOT NULL,
  "due_date" TIMESTAMP(6) NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "status" "installment_status" NOT NULL DEFAULT 'pending',
  "paid_at" TIMESTAMP(6),
  "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "loan_installments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "payments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "installment_id" UUID NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "paid_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "users_cpf_key" ON "users"("cpf");
CREATE UNIQUE INDEX "loan_installments_loan_id_installment_number_key"
  ON "loan_installments"("loan_id", "installment_number");
ALTER TABLE "loans"
  ADD CONSTRAINT "loans_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "loans"
  ADD CONSTRAINT "loans_reviewed_by_fkey"
  FOREIGN KEY ("reviewed_by") REFERENCES "users"("id")
  ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "loan_installments"
  ADD CONSTRAINT "loan_installments_loan_id_fkey"
  FOREIGN KEY ("loan_id") REFERENCES "loans"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "payments"
  ADD CONSTRAINT "payments_installment_id_fkey"
  FOREIGN KEY ("installment_id") REFERENCES "loan_installments"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;
