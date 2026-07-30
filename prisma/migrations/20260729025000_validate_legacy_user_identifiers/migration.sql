BEGIN;

-- This migration intentionally sorts before identifier normalization. On new
-- installations it guarantees that normalization removes only the supported CPF
-- mask, never arbitrary letters or symbols from legacy identity data.
LOCK TABLE "users" IN SHARE MODE;

DO $migration_preflight$
DECLARE
  violation_count BIGINT;
BEGIN
  SELECT COUNT(*)
  INTO violation_count
  FROM "users"
  WHERE
    "cpf" !~ '^[0-9]{11}$'
    AND "cpf" !~ '^[0-9]{3}\.[0-9]{3}\.[0-9]{3}-[0-9]{2}$';

  IF violation_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'Migration preflight failed for CPF normalization: %s existing row(s) contain unsupported characters or formatting.',
        violation_count
      ),
      HINT = 'Accept only 11 digits or the NNN.NNN.NNN-NN mask; correct other values deliberately before retrying.';
  END IF;
END
$migration_preflight$;

COMMIT;
