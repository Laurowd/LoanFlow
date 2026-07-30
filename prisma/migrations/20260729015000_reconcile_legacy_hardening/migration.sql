BEGIN;

-- Reconcile the original hardening migration atomically without rewriting its history.
LOCK TABLE "users", "loans", "loan_installments", "payments" IN SHARE MODE;

DO $migration_preflight$
DECLARE
  violation_count BIGINT;
BEGIN
  SELECT COUNT(*)
  INTO violation_count
  FROM "users"
  WHERE (char_length(trim("name")) BETWEEN 3 AND 120) IS NOT TRUE;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for users_name_check: %s existing row(s) have a trimmed name outside 3..120 characters.',
        violation_count
      ),
      HINT = 'Review the offending users before rerunning; this migration made no changes.';
  END IF;

  SELECT COUNT(*)
  INTO violation_count
  FROM "users"
  WHERE (char_length(trim("email")) > 0) IS NOT TRUE;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for users_email_check: %s existing row(s) have a blank email.',
        violation_count
      ),
      HINT = 'Review the offending users before rerunning; this migration made no changes.';
  END IF;

  SELECT COUNT(*)
  INTO violation_count
  FROM "users"
  WHERE (char_length("cpf") BETWEEN 11 AND 14) IS NOT TRUE;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for users_cpf_check: %s existing row(s) have a CPF length outside 11..14 characters.',
        violation_count
      ),
      HINT = 'Review the offending users before rerunning; this migration made no changes.';
  END IF;

  SELECT COUNT(*)
  INTO violation_count
  FROM "users"
  WHERE ("monthly_income" > 0 AND "monthly_income" <= 10000000) IS NOT TRUE;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for users_monthly_income_check: %s existing row(s) have monthly_income outside (0, 10000000].',
        violation_count
      ),
      HINT = 'Review the offending users before rerunning; financial values are never changed automatically.';
  END IF;

  SELECT COUNT(*)
  INTO violation_count
  FROM "users"
  WHERE ("credit_score" BETWEEN 1 AND 1000) IS NOT TRUE;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for users_credit_score_check: %s existing row(s) have credit_score outside 1..1000.',
        violation_count
      ),
      HINT = 'Review the offending users before rerunning; this migration made no changes.';
  END IF;

  SELECT COUNT(*)
  INTO violation_count
  FROM "loans"
  WHERE ("amount" BETWEEN 100 AND 1000000) IS NOT TRUE;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for loans_amount_check: %s existing row(s) have amount outside 100..1000000.',
        violation_count
      ),
      HINT = 'Review the offending loans before rerunning; financial values are never changed automatically.';
  END IF;

  SELECT COUNT(*)
  INTO violation_count
  FROM "loans"
  WHERE ("interest_rate" >= 0) IS NOT TRUE;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for loans_interest_rate_check: %s existing row(s) have a negative interest_rate.',
        violation_count
      ),
      HINT = 'Review the offending loans before rerunning; financial values are never changed automatically.';
  END IF;

  SELECT COUNT(*)
  INTO violation_count
  FROM "loans"
  WHERE ("installments" BETWEEN 1 AND 36) IS NOT TRUE;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for loans_installments_check: %s existing row(s) have installments outside 1..36.',
        violation_count
      ),
      HINT = 'Review the offending loans before rerunning; this migration made no changes.';
  END IF;

  SELECT COUNT(*)
  INTO violation_count
  FROM "loans"
  WHERE ("installment_value" > 0) IS NOT TRUE;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for loans_installment_value_check: %s existing row(s) have a non-positive installment_value.',
        violation_count
      ),
      HINT = 'Review the offending loans before rerunning; financial values are never changed automatically.';
  END IF;

  SELECT COUNT(*)
  INTO violation_count
  FROM "loans"
  WHERE ("total_payable" > 0) IS NOT TRUE;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for loans_total_payable_check: %s existing row(s) have a non-positive total_payable.',
        violation_count
      ),
      HINT = 'Review the offending loans before rerunning; financial values are never changed automatically.';
  END IF;

  SELECT COUNT(*)
  INTO violation_count
  FROM "loan_installments"
  WHERE ("installment_number" > 0) IS NOT TRUE;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for loan_installments_installment_number_check: %s existing row(s) have a non-positive installment_number.',
        violation_count
      ),
      HINT = 'Review the offending installments before rerunning; this migration made no changes.';
  END IF;

  SELECT COUNT(*)
  INTO violation_count
  FROM "loan_installments"
  WHERE ("amount" > 0) IS NOT TRUE;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for loan_installments_amount_check: %s existing row(s) have a non-positive amount.',
        violation_count
      ),
      HINT = 'Review the offending installments before rerunning; financial values are never changed automatically.';
  END IF;

  SELECT COUNT(*)
  INTO violation_count
  FROM "payments"
  WHERE ("amount" > 0) IS NOT TRUE;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for payments_amount_check: %s existing row(s) have a non-positive amount.',
        violation_count
      ),
      HINT = 'Review the offending payments before rerunning; financial values are never changed automatically.';
  END IF;

  SELECT COUNT(*)
  INTO violation_count
  FROM (
    SELECT "installment_id"
    FROM "payments"
    GROUP BY "installment_id"
    HAVING COUNT(*) > 1
  ) AS duplicate_installments;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for payments_installment_id_key: %s installment(s) have duplicate payment records.',
        violation_count
      ),
      HINT = 'Resolve duplicate payments deliberately before rerunning; no payment is deleted automatically.';
  END IF;
END
$migration_preflight$;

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

COMMIT;
