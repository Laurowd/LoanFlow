export interface LegacySchemaColumn {
  tableName: string;
  columnName: string;
  dataType: string;
  udtName: string;
  characterMaximumLength: number | null;
  numericPrecision: number | null;
  numericScale: number | null;
  datetimePrecision: number | null;
  nullable: boolean;
  columnDefault: string | null;
}

export interface LegacySchemaConstraint {
  tableName: string;
  name: string;
  type: 'p' | 'f';
  definition: string;
}

export interface LegacySchemaIndex {
  tableName: string;
  name: string;
  unique: boolean;
  primary: boolean;
  valid: boolean;
  ready: boolean;
  live: boolean;
  keys: string;
  predicate: string | null;
}

export interface LegacySchemaEnumValue {
  typeName: string;
  label: string;
  order: number;
}

export interface LegacySchemaFingerprint {
  columns: LegacySchemaColumn[];
  constraints: LegacySchemaConstraint[];
  indexes: LegacySchemaIndex[];
  enumValues: LegacySchemaEnumValue[];
}

type DefaultKind = 'none' | 'uuid' | 'now' | 'user-role' | 'loan-status' | 'installment-status';

interface ExpectedColumn {
  tableName: string;
  columnName: string;
  type: string;
  nullable: boolean;
  defaultKind: DefaultKind;
}

function expectedColumns(hardened: boolean): ExpectedColumn[] {
  const hardenedTimestampNullable = !hardened;

  return [
    {
      tableName: 'users',
      columnName: 'id',
      type: 'uuid',
      nullable: false,
      defaultKind: 'uuid',
    },
    {
      tableName: 'users',
      columnName: 'name',
      type: `varchar(${hardened ? 120 : 100})`,
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'users',
      columnName: 'email',
      type: `varchar(${hardened ? 254 : 150})`,
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'users',
      columnName: 'password_hash',
      type: 'varchar(255)',
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'users',
      columnName: 'cpf',
      type: 'varchar(14)',
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'users',
      columnName: 'monthly_income',
      type: 'numeric(12,2)',
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'users',
      columnName: 'credit_score',
      type: 'integer',
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'users',
      columnName: 'role',
      type: 'enum(user_role)',
      nullable: false,
      defaultKind: 'user-role',
    },
    {
      tableName: 'users',
      columnName: 'created_at',
      type: 'timestamp(6)',
      nullable: hardenedTimestampNullable,
      defaultKind: 'now',
    },
    {
      tableName: 'loans',
      columnName: 'id',
      type: 'uuid',
      nullable: false,
      defaultKind: 'uuid',
    },
    {
      tableName: 'loans',
      columnName: 'user_id',
      type: 'uuid',
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'loans',
      columnName: 'amount',
      type: 'numeric(12,2)',
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'loans',
      columnName: 'interest_rate',
      type: 'numeric(5,2)',
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'loans',
      columnName: 'installments',
      type: 'integer',
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'loans',
      columnName: 'installment_value',
      type: 'numeric(12,2)',
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'loans',
      columnName: 'total_payable',
      type: 'numeric(12,2)',
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'loans',
      columnName: 'status',
      type: 'enum(loan_status)',
      nullable: false,
      defaultKind: 'loan-status',
    },
    {
      tableName: 'loans',
      columnName: 'decision_reason',
      type: 'text',
      nullable: true,
      defaultKind: 'none',
    },
    {
      tableName: 'loans',
      columnName: 'reviewed_by',
      type: 'uuid',
      nullable: true,
      defaultKind: 'none',
    },
    {
      tableName: 'loans',
      columnName: 'reviewed_at',
      type: 'timestamp(6)',
      nullable: true,
      defaultKind: 'none',
    },
    {
      tableName: 'loans',
      columnName: 'created_at',
      type: 'timestamp(6)',
      nullable: hardenedTimestampNullable,
      defaultKind: 'now',
    },
    {
      tableName: 'loans',
      columnName: 'updated_at',
      type: 'timestamp(6)',
      nullable: hardenedTimestampNullable,
      defaultKind: 'now',
    },
    {
      tableName: 'loan_installments',
      columnName: 'id',
      type: 'uuid',
      nullable: false,
      defaultKind: 'uuid',
    },
    {
      tableName: 'loan_installments',
      columnName: 'loan_id',
      type: 'uuid',
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'loan_installments',
      columnName: 'installment_number',
      type: 'integer',
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'loan_installments',
      columnName: 'due_date',
      type: 'timestamp(6)',
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'loan_installments',
      columnName: 'amount',
      type: 'numeric(12,2)',
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'loan_installments',
      columnName: 'status',
      type: 'enum(installment_status)',
      nullable: false,
      defaultKind: 'installment-status',
    },
    {
      tableName: 'loan_installments',
      columnName: 'paid_at',
      type: 'timestamp(6)',
      nullable: true,
      defaultKind: 'none',
    },
    {
      tableName: 'loan_installments',
      columnName: 'created_at',
      type: 'timestamp(6)',
      nullable: hardenedTimestampNullable,
      defaultKind: 'now',
    },
    {
      tableName: 'payments',
      columnName: 'id',
      type: 'uuid',
      nullable: false,
      defaultKind: 'uuid',
    },
    {
      tableName: 'payments',
      columnName: 'installment_id',
      type: 'uuid',
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'payments',
      columnName: 'amount',
      type: 'numeric(12,2)',
      nullable: false,
      defaultKind: 'none',
    },
    {
      tableName: 'payments',
      columnName: 'paid_at',
      type: 'timestamp(6)',
      nullable: hardenedTimestampNullable,
      defaultKind: 'now',
    },
    {
      tableName: 'payments',
      columnName: 'created_at',
      type: 'timestamp(6)',
      nullable: hardenedTimestampNullable,
      defaultKind: 'now',
    },
  ];
}

const expectedConstraints = [
  'loan_installments|loan_installments_loan_id_fkey|f|FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE',
  'loan_installments|loan_installments_pkey|p|PRIMARY KEY (id)',
  'loans|loans_pkey|p|PRIMARY KEY (id)',
  'loans|loans_reviewed_by_fkey|f|FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL',
  'loans|loans_user_id_fkey|f|FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE',
  'payments|payments_installment_id_fkey|f|FOREIGN KEY (installment_id) REFERENCES loan_installments(id) ON DELETE CASCADE',
  'payments|payments_pkey|p|PRIMARY KEY (id)',
  'users|users_pkey|p|PRIMARY KEY (id)',
].sort();

const baselineIndexes = [
  'loan_installments|loan_installments_loan_id_installment_number_key|true|false|true|true|true|loan_id,installment_number|',
  'loan_installments|loan_installments_pkey|true|true|true|true|true|id|',
  'loans|loans_pkey|true|true|true|true|true|id|',
  'payments|payments_pkey|true|true|true|true|true|id|',
  'users|users_cpf_key|true|false|true|true|true|cpf|',
  'users|users_email_key|true|false|true|true|true|email|',
  'users|users_pkey|true|true|true|true|true|id|',
];

const hardenedIndexes = [
  ...baselineIndexes,
  'loan_installments|loan_installments_loan_id_due_date_idx|false|false|true|true|true|loan_id,due_date|',
  'loans|loans_reviewed_by_idx|false|false|true|true|true|reviewed_by|',
  'loans|loans_status_created_at_idx|false|false|true|true|true|status,created_at DESC|',
  'loans|loans_user_id_created_at_idx|false|false|true|true|true|user_id,created_at DESC|',
  'payments|payments_installment_id_key|true|false|true|true|true|installment_id|',
];

const expectedEnums = [
  'installment_status|pending|1',
  'installment_status|paid|2',
  'installment_status|overdue|3',
  'loan_status|pending_review|1',
  'loan_status|auto_approved|2',
  'loan_status|approved|3',
  'loan_status|rejected|4',
  'loan_status|active|5',
  'loan_status|paid|6',
  'user_role|user|1',
  'user_role|admin|2',
].sort();

function describeType(column: LegacySchemaColumn) {
  if (column.dataType === 'character varying') {
    return `varchar(${column.characterMaximumLength ?? ''})`;
  }

  if (column.dataType === 'numeric') {
    return `numeric(${column.numericPrecision ?? ''},${column.numericScale ?? ''})`;
  }

  if (column.dataType === 'timestamp without time zone') {
    return `timestamp(${column.datetimePrecision ?? ''})`;
  }

  if (column.dataType === 'USER-DEFINED') {
    return `enum(${column.udtName})`;
  }

  return column.dataType;
}

function defaultMatches(actual: string | null, expected: DefaultKind) {
  if (expected === 'none') {
    return actual === null;
  }

  if (expected === 'uuid') {
    return actual === 'gen_random_uuid()';
  }

  if (expected === 'now') {
    return actual === 'now()' || actual === 'CURRENT_TIMESTAMP';
  }

  const enumDefaults: Record<Exclude<DefaultKind, 'none' | 'uuid' | 'now'>, string> = {
    'user-role': "'user'::user_role",
    'loan-status': "'pending_review'::loan_status",
    'installment-status': "'pending'::installment_status",
  };

  return actual === enumDefaults[expected];
}

function columnsMatch(actualColumns: LegacySchemaColumn[], hardened: boolean) {
  const actualByName = new Map(
    actualColumns.map((column) => [`${column.tableName}.${column.columnName}`, column]),
  );
  const expected = expectedColumns(hardened);

  if (actualByName.size !== expected.length || actualColumns.length !== expected.length) {
    return false;
  }

  return expected.every((expectedColumn) => {
    const actual = actualByName.get(`${expectedColumn.tableName}.${expectedColumn.columnName}`);

    return (
      actual !== undefined &&
      describeType(actual) === expectedColumn.type &&
      actual.nullable === expectedColumn.nullable &&
      defaultMatches(actual.columnDefault, expectedColumn.defaultKind)
    );
  });
}

function arraysEqual(actual: string[], expected: string[]) {
  return (
    actual.length === expected.length && actual.every((value, index) => value === expected[index])
  );
}

export function assertLegacySchemaFingerprint(fingerprint: LegacySchemaFingerprint) {
  const constraintSignatures = fingerprint.constraints
    .map(
      (constraint) =>
        `${constraint.tableName}|${constraint.name}|${constraint.type}|${constraint.definition}`,
    )
    .sort();
  const indexSignatures = fingerprint.indexes
    .map(
      (index) =>
        `${index.tableName}|${index.name}|${index.unique}|${index.primary}|${index.valid}|${
          index.ready
        }|${index.live}|${index.keys}|${index.predicate ?? ''}`,
    )
    .sort();
  const enumSignatures = fingerprint.enumValues
    .map((value) => `${value.typeName}|${value.label}|${value.order}`)
    .sort();

  const commonStructureMatches =
    arraysEqual(constraintSignatures, expectedConstraints) &&
    arraysEqual(enumSignatures, expectedEnums);
  const baselineMatches =
    commonStructureMatches &&
    columnsMatch(fingerprint.columns, false) &&
    arraysEqual(indexSignatures, [...baselineIndexes].sort());
  const hardenedMatches =
    commonStructureMatches &&
    columnsMatch(fingerprint.columns, true) &&
    arraysEqual(indexSignatures, [...hardenedIndexes].sort());

  if (!baselineMatches && !hardenedMatches) {
    throw new Error(
      'The legacy LoanFlow schema does not match a published structural fingerprint ' +
        '(columns, types, defaults, primary/foreign keys, unique indexes, or enums differ). ' +
        'Refusing to adopt migration history.',
    );
  }

  return hardenedMatches ? 'legacy-hardened' : 'baseline';
}
