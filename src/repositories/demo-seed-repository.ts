import { sql } from '../database/db.js';

export type DemoSeedSql = (
  template: TemplateStringsArray,
  ...parameters: readonly unknown[]
) => Promise<Array<Record<string, unknown>>>;

export interface DemoUserData {
  name: string;
  email: string;
  passwordHash: string;
  cpf: string;
  monthlyIncome: number;
  creditScore: number;
  role: 'user' | 'admin';
}

export interface DemoLoanData {
  id: string;
  userId: string;
  amount: number;
  interestRate: number;
  installments: number;
  installmentValue: number;
  totalPayable: number;
  status: 'pending_review' | 'active';
  decisionReason: string;
}

export interface DemoInstallmentData {
  loanId: string;
  installmentNumber: number;
  dueDate: Date;
  amount: number;
  status: 'pending' | 'paid';
}

export interface SeededRecord {
  id: string;
}

export class DemoSeedRepository {
  constructor(private readonly database: DemoSeedSql = sql as unknown as DemoSeedSql) {}

  async upsertUser(data: DemoUserData): Promise<SeededRecord> {
    const [user] = await this.database`
      INSERT INTO users (
        name,
        email,
        password_hash,
        cpf,
        monthly_income,
        credit_score,
        role
      ) VALUES (
        ${data.name},
        ${data.email},
        ${data.passwordHash},
        ${data.cpf},
        ${data.monthlyIncome},
        ${data.creditScore},
        ${data.role}
      )
      ON CONFLICT (cpf) DO UPDATE SET
        password_hash = EXCLUDED.password_hash,
        monthly_income = EXCLUDED.monthly_income,
        credit_score = EXCLUDED.credit_score,
        role = EXCLUDED.role
      WHERE users.name = EXCLUDED.name
        AND users.email = EXCLUDED.email
      RETURNING id
    `;

    if (!user) {
      throw new Error(
        `Refusing to overwrite the existing account that owns demo CPF ${data.cpf}. ` +
          'Its immutable demo identity does not match the configured account.',
      );
    }

    return { id: String(user.id) };
  }

  async upsertLoan(data: DemoLoanData): Promise<SeededRecord> {
    await this.database`
      INSERT INTO loans (
        id,
        user_id,
        amount,
        interest_rate,
        installments,
        installment_value,
        total_payable,
        status,
        decision_reason
      ) VALUES (
        ${data.id},
        ${data.userId},
        ${data.amount},
        ${data.interestRate},
        ${data.installments},
        ${data.installmentValue},
        ${data.totalPayable},
        ${data.status},
        ${data.decisionReason}
      )
      ON CONFLICT (id) DO NOTHING
    `;

    return { id: data.id };
  }

  async upsertInstallment(data: DemoInstallmentData): Promise<void> {
    await this.database`
      INSERT INTO loan_installments (
        loan_id,
        installment_number,
        due_date,
        amount,
        status
      ) VALUES (
        ${data.loanId},
        ${data.installmentNumber},
        ${data.dueDate},
        ${data.amount},
        ${data.status}
      )
      ON CONFLICT (loan_id, installment_number) DO NOTHING
    `;
  }
}
