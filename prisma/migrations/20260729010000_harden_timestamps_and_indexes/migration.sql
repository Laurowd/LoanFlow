ALTER TABLE "users"
  ALTER COLUMN "name" SET DATA TYPE VARCHAR(120),
  ALTER COLUMN "email" SET DATA TYPE VARCHAR(254);

UPDATE "users"
SET "created_at" = CURRENT_TIMESTAMP
WHERE "created_at" IS NULL;

UPDATE "loans"
SET
  "created_at" = COALESCE("created_at", CURRENT_TIMESTAMP),
  "updated_at" = COALESCE("updated_at", CURRENT_TIMESTAMP)
WHERE "created_at" IS NULL OR "updated_at" IS NULL;

UPDATE "loan_installments"
SET "created_at" = CURRENT_TIMESTAMP
WHERE "created_at" IS NULL;

UPDATE "payments"
SET
  "paid_at" = COALESCE("paid_at", CURRENT_TIMESTAMP),
  "created_at" = COALESCE("created_at", CURRENT_TIMESTAMP)
WHERE "paid_at" IS NULL OR "created_at" IS NULL;

ALTER TABLE "users"
  ALTER COLUMN "created_at" SET NOT NULL;

ALTER TABLE "loans"
  ALTER COLUMN "created_at" SET NOT NULL,
  ALTER COLUMN "updated_at" SET NOT NULL;

ALTER TABLE "loan_installments"
  ALTER COLUMN "created_at" SET NOT NULL;

ALTER TABLE "payments"
  ALTER COLUMN "paid_at" SET NOT NULL,
  ALTER COLUMN "created_at" SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_name_check'
  ) THEN
    ALTER TABLE "users"
      ADD CONSTRAINT "users_name_check"
      CHECK (char_length(trim("name")) BETWEEN 3 AND 120);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_email_check'
  ) THEN
    ALTER TABLE "users"
      ADD CONSTRAINT "users_email_check"
      CHECK (char_length(trim("email")) > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_cpf_check'
  ) THEN
    ALTER TABLE "users"
      ADD CONSTRAINT "users_cpf_check"
      CHECK (char_length("cpf") BETWEEN 11 AND 14);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_monthly_income_check'
  ) THEN
    ALTER TABLE "users"
      ADD CONSTRAINT "users_monthly_income_check"
      CHECK ("monthly_income" > 0 AND "monthly_income" <= 10000000);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_credit_score_check'
  ) THEN
    ALTER TABLE "users"
      ADD CONSTRAINT "users_credit_score_check"
      CHECK ("credit_score" BETWEEN 1 AND 1000);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'loans_amount_check'
  ) THEN
    ALTER TABLE "loans"
      ADD CONSTRAINT "loans_amount_check"
      CHECK ("amount" BETWEEN 100 AND 1000000);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'loans_interest_rate_check'
  ) THEN
    ALTER TABLE "loans"
      ADD CONSTRAINT "loans_interest_rate_check"
      CHECK ("interest_rate" >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'loans_installments_check'
  ) THEN
    ALTER TABLE "loans"
      ADD CONSTRAINT "loans_installments_check"
      CHECK ("installments" BETWEEN 1 AND 36);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'loans_installment_value_check'
  ) THEN
    ALTER TABLE "loans"
      ADD CONSTRAINT "loans_installment_value_check"
      CHECK ("installment_value" > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'loans_total_payable_check'
  ) THEN
    ALTER TABLE "loans"
      ADD CONSTRAINT "loans_total_payable_check"
      CHECK ("total_payable" > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'loan_installments_installment_number_check'
  ) THEN
    ALTER TABLE "loan_installments"
      ADD CONSTRAINT "loan_installments_installment_number_check"
      CHECK ("installment_number" > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'loan_installments_amount_check'
  ) THEN
    ALTER TABLE "loan_installments"
      ADD CONSTRAINT "loan_installments_amount_check"
      CHECK ("amount" > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'payments_amount_check'
  ) THEN
    ALTER TABLE "payments"
      ADD CONSTRAINT "payments_amount_check"
      CHECK ("amount" > 0);
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS "payments_installment_id_key"
  ON "payments"("installment_id");

CREATE INDEX IF NOT EXISTS "loans_user_id_created_at_idx"
  ON "loans"("user_id", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "loans_status_created_at_idx"
  ON "loans"("status", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "loans_reviewed_by_idx"
  ON "loans"("reviewed_by");

CREATE INDEX IF NOT EXISTS "loan_installments_loan_id_due_date_idx"
  ON "loan_installments"("loan_id", "due_date");
