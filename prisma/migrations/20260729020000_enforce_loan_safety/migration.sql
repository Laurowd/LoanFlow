BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "loans"
    WHERE "reviewed_by" = "user_id"
  ) THEN
    RAISE EXCEPTION
      'Cannot enforce reviewer separation: loans reviewed by their own borrower exist.';
  END IF;
END
$$;

ALTER TABLE "loans"
  ADD COLUMN "idempotency_key" VARCHAR(128);

ALTER TABLE "loan_installments"
  ALTER COLUMN "due_date" SET DATA TYPE DATE
  USING "due_date"::date;

ALTER TABLE "loans"
  ADD CONSTRAINT "loans_reviewer_not_borrower_check"
  CHECK ("reviewed_by" IS NULL OR "reviewed_by" <> "user_id");

CREATE UNIQUE INDEX "loans_user_id_idempotency_key_key"
  ON "loans"("user_id", "idempotency_key");

COMMIT;
