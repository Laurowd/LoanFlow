BEGIN;

LOCK TABLE "users" IN SHARE MODE;

DO $migration_preflight$
DECLARE
  violation_count BIGINT;
BEGIN
  SELECT COUNT(*)
  INTO violation_count
  FROM "users"
  WHERE char_length(regexp_replace("cpf", '[^0-9]', '', 'g')) <> 11;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for users_cpf_check: %s existing row(s) cannot be normalized to exactly 11 CPF digits.',
        violation_count
      ),
      HINT = 'Correct invalid CPFs deliberately before retrying; this migration made no changes.';
  END IF;

  SELECT COUNT(*)
  INTO violation_count
  FROM (
    SELECT regexp_replace("cpf", '[^0-9]', '', 'g')
    FROM "users"
    GROUP BY regexp_replace("cpf", '[^0-9]', '', 'g')
    HAVING COUNT(*) > 1
  ) AS duplicate_cpfs;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for users_cpf_key: %s normalized CPF value(s) would collide.',
        violation_count
      ),
      HINT = 'Resolve duplicate identities deliberately; this migration never merges or deletes users.';
  END IF;

  SELECT COUNT(*)
  INTO violation_count
  FROM "users"
  WHERE char_length(lower(trim("email"))) = 0;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for users_email_check: %s existing row(s) have a blank normalized email.',
        violation_count
      ),
      HINT = 'Correct blank emails deliberately before retrying; this migration made no changes.';
  END IF;

  SELECT COUNT(*)
  INTO violation_count
  FROM (
    SELECT lower(trim("email"))
    FROM "users"
    GROUP BY lower(trim("email"))
    HAVING COUNT(*) > 1
  ) AS duplicate_emails;

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for users_email_key: %s normalized email value(s) would collide.',
        violation_count
      ),
      HINT = 'Resolve duplicate identities deliberately; this migration never merges or deletes users.';
  END IF;
END
$migration_preflight$;

UPDATE "users"
SET
  "cpf" = regexp_replace("cpf", '[^0-9]', '', 'g'),
  "email" = lower(trim("email"))
WHERE
  "cpf" <> regexp_replace("cpf", '[^0-9]', '', 'g')
  OR "email" <> lower(trim("email"));

ALTER TABLE "users"
  ALTER COLUMN "cpf" SET DATA TYPE VARCHAR(11),
  DROP CONSTRAINT IF EXISTS "users_cpf_check",
  DROP CONSTRAINT IF EXISTS "users_email_check";

ALTER TABLE "users"
  ADD CONSTRAINT "users_cpf_check"
    CHECK ("cpf" ~ '^[0-9]{11}$'),
  ADD CONSTRAINT "users_email_check"
    CHECK ("email" = lower(trim("email")) AND char_length("email") > 0);

COMMIT;
