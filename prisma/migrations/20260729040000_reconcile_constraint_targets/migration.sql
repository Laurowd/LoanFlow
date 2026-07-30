BEGIN;

-- Recreate every application check and secondary index on its intended target.
-- Older published SQL used schema-global name checks/IF NOT EXISTS, which could
-- silently accept an unrelated object with the same name.
LOCK TABLE "users", "loans", "loan_installments", "payments" IN SHARE MODE;

ALTER TABLE "users"
  DROP CONSTRAINT IF EXISTS "users_name_check",
  DROP CONSTRAINT IF EXISTS "users_email_check",
  DROP CONSTRAINT IF EXISTS "users_cpf_check",
  DROP CONSTRAINT IF EXISTS "users_monthly_income_check",
  DROP CONSTRAINT IF EXISTS "users_credit_score_check";

ALTER TABLE "users"
  ADD CONSTRAINT "users_name_check"
    CHECK (char_length(trim("name")) BETWEEN 3 AND 120),
  ADD CONSTRAINT "users_email_check"
    CHECK ("email" = lower(trim("email")) AND char_length("email") > 0),
  ADD CONSTRAINT "users_cpf_check"
    CHECK ("cpf" ~ '^[0-9]{11}$'),
  ADD CONSTRAINT "users_monthly_income_check"
    CHECK ("monthly_income" > 0 AND "monthly_income" <= 10000000),
  ADD CONSTRAINT "users_credit_score_check"
    CHECK ("credit_score" BETWEEN 1 AND 1000);

ALTER TABLE "loans"
  DROP CONSTRAINT IF EXISTS "loans_amount_check",
  DROP CONSTRAINT IF EXISTS "loans_interest_rate_check",
  DROP CONSTRAINT IF EXISTS "loans_installments_check",
  DROP CONSTRAINT IF EXISTS "loans_installment_value_check",
  DROP CONSTRAINT IF EXISTS "loans_total_payable_check",
  DROP CONSTRAINT IF EXISTS "loans_reviewer_not_borrower_check";

ALTER TABLE "loans"
  ADD CONSTRAINT "loans_amount_check"
    CHECK ("amount" BETWEEN 100 AND 1000000),
  ADD CONSTRAINT "loans_interest_rate_check"
    CHECK ("interest_rate" >= 0),
  ADD CONSTRAINT "loans_installments_check"
    CHECK ("installments" BETWEEN 1 AND 36),
  ADD CONSTRAINT "loans_installment_value_check"
    CHECK ("installment_value" > 0),
  ADD CONSTRAINT "loans_total_payable_check"
    CHECK ("total_payable" > 0),
  ADD CONSTRAINT "loans_reviewer_not_borrower_check"
    CHECK ("reviewed_by" IS NULL OR "reviewed_by" <> "user_id");

ALTER TABLE "loan_installments"
  DROP CONSTRAINT IF EXISTS "loan_installments_installment_number_check",
  DROP CONSTRAINT IF EXISTS "loan_installments_amount_check";

ALTER TABLE "loan_installments"
  ADD CONSTRAINT "loan_installments_installment_number_check"
    CHECK ("installment_number" > 0),
  ADD CONSTRAINT "loan_installments_amount_check"
    CHECK ("amount" > 0);

ALTER TABLE "payments"
  DROP CONSTRAINT IF EXISTS "payments_amount_check";

ALTER TABLE "payments"
  ADD CONSTRAINT "payments_amount_check"
    CHECK ("amount" > 0);

DO $index_preflight$
DECLARE
  expected_index RECORD;
  existing_relation RECORD;
  expected_table_oid OID;
  actual_table_oid OID;
BEGIN
  FOR expected_index IN
    SELECT *
    FROM (
      VALUES
        ('payments_installment_id_key', 'payments'),
        ('loans_user_id_created_at_idx', 'loans'),
        ('loans_status_created_at_idx', 'loans'),
        ('loans_reviewed_by_idx', 'loans'),
        ('loan_installments_loan_id_due_date_idx', 'loan_installments'),
        ('loans_user_id_idempotency_key_key', 'loans')
    ) AS indexes(index_name, table_name)
  LOOP
    SELECT relation.oid, relation.relkind
    INTO existing_relation
    FROM pg_class AS relation
    INNER JOIN pg_namespace AS namespace
      ON namespace.oid = relation.relnamespace
    WHERE namespace.nspname = current_schema()
      AND relation.relname = expected_index.index_name;

    IF existing_relation.oid IS NOT NULL THEN
      IF existing_relation.relkind NOT IN ('i', 'I') THEN
        RAISE EXCEPTION
          'Cannot reconcile index "%": an object of another type owns that name.',
          expected_index.index_name;
      END IF;

      SELECT index_record.indrelid
      INTO actual_table_oid
      FROM pg_index AS index_record
      WHERE index_record.indexrelid = existing_relation.oid;

      SELECT to_regclass(
        format('%I.%I', current_schema(), expected_index.table_name)
      )::OID
      INTO expected_table_oid;

      IF actual_table_oid <> expected_table_oid THEN
        RAISE EXCEPTION
          'Cannot reconcile index "%": it belongs to a different table.',
          expected_index.index_name;
      END IF;
    END IF;
  END LOOP;
END
$index_preflight$;

DROP INDEX IF EXISTS "payments_installment_id_key";
DROP INDEX IF EXISTS "loans_user_id_created_at_idx";
DROP INDEX IF EXISTS "loans_status_created_at_idx";
DROP INDEX IF EXISTS "loans_reviewed_by_idx";
DROP INDEX IF EXISTS "loan_installments_loan_id_due_date_idx";
DROP INDEX IF EXISTS "loans_user_id_idempotency_key_key";

CREATE UNIQUE INDEX "payments_installment_id_key"
  ON "payments"("installment_id");

CREATE INDEX "loans_user_id_created_at_idx"
  ON "loans"("user_id", "created_at" DESC);

CREATE INDEX "loans_status_created_at_idx"
  ON "loans"("status", "created_at" DESC);

CREATE INDEX "loans_reviewed_by_idx"
  ON "loans"("reviewed_by");

CREATE INDEX "loan_installments_loan_id_due_date_idx"
  ON "loan_installments"("loan_id", "due_date");

CREATE UNIQUE INDEX "loans_user_id_idempotency_key_key"
  ON "loans"("user_id", "idempotency_key");

COMMIT;
