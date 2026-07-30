import type postgres from 'postgres';
import { sql } from '../database/db.js';

export type DatabaseClient = postgres.Sql | postgres.TransactionSql;

export type LoanStatus =
  'pending_review' | 'auto_approved' | 'approved' | 'rejected' | 'active' | 'paid';

export interface CreateLoanDTO {
  userId: string;
  amount: number;
  interestRate: number;
  installments: number;
  installmentValue: number;
  totalPayable: number;
  status: LoanStatus;
  decisionReason: string;
}

export interface CreateInstallmentDTO {
  loanId: string;
  installmentNumber: number;
  dueDate: Date;
  amount: number;
}

export class LoanRepository {
  private readonly database: postgres.Sql;

  constructor(database: DatabaseClient = sql) {
    // postgres.js transaction clients are callable at runtime, but its published
    // TransactionSql type loses the call signature through Omit<Sql, ...>.
    this.database = database as unknown as postgres.Sql;
  }

  withDatabase(database: DatabaseClient) {
    return new LoanRepository(database);
  }

  async withTransaction<T>(
    operation: (repository: LoanRepository, database: postgres.TransactionSql) => Promise<T>,
  ): Promise<T> {
    if (typeof this.database.begin === 'function') {
      return (await this.database.begin(async (transaction) => {
        return await operation(this.withDatabase(transaction), transaction);
      })) as T;
    }

    const transactionDatabase = this.database as unknown as postgres.TransactionSql;

    return (await transactionDatabase.savepoint(async (transaction) => {
      return await operation(this.withDatabase(transaction), transaction);
    })) as T;
  }

  async createLoan(data: CreateLoanDTO) {
    const [loan] = await this.database`
      INSERT INTO loans (
        user_id,
        amount,
        interest_rate,
        installments,
        installment_value,
        total_payable,
        status,
        decision_reason
      ) VALUES (
        ${data.userId},
        ${data.amount},
        ${data.interestRate},
        ${data.installments},
        ${data.installmentValue},
        ${data.totalPayable},
        ${data.status},
        ${data.decisionReason}
      )
      RETURNING *
    `;

    return loan;
  }

  async createInstallments(installments: CreateInstallmentDTO[]) {
    if (installments.length === 0) {
      return [];
    }

    const dbInstallments = installments.map((installment) => ({
      loan_id: installment.loanId,
      installment_number: installment.installmentNumber,
      due_date: installment.dueDate,
      amount: installment.amount,
      status: 'pending',
    }));

    return await this.database`
      INSERT INTO loan_installments ${this.database(dbInstallments)}
      ON CONFLICT (loan_id, installment_number) DO NOTHING
      RETURNING *
    `;
  }

  async findById(id: string) {
    const [loan] = await this.database`
      SELECT * FROM loans WHERE id = ${id}
    `;

    return loan;
  }

  async findByUserId(userId: string) {
    return await this.database`
      SELECT * FROM loans
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
    `;
  }

  async findInstallments(loanId: string) {
    return await this.database`
      SELECT * FROM loan_installments
      WHERE loan_id = ${loanId}
      ORDER BY installment_number ASC
    `;
  }

  async findLoanWithUser(id: string) {
    const [loan] = await this.database`
      SELECT
        loans.*,
        users.name AS user_name,
        users.email AS user_email,
        users.cpf AS user_cpf,
        users.monthly_income AS user_monthly_income,
        users.credit_score AS user_credit_score
      FROM loans
      INNER JOIN users ON users.id = loans.user_id
      WHERE loans.id = ${id}
    `;

    return loan;
  }

  async findAll(status?: string) {
    if (status) {
      return await this.database`
        SELECT
          loans.*,
          users.name AS user_name,
          users.email AS user_email,
          users.monthly_income AS user_monthly_income,
          users.credit_score AS user_credit_score
        FROM loans
        INNER JOIN users ON users.id = loans.user_id
        WHERE loans.status = ${status}
        ORDER BY loans.created_at DESC
      `;
    }

    return await this.database`
      SELECT
        loans.*,
        users.name AS user_name,
        users.email AS user_email,
        users.monthly_income AS user_monthly_income,
        users.credit_score AS user_credit_score
      FROM loans
      INNER JOIN users ON users.id = loans.user_id
      ORDER BY loans.created_at DESC
    `;
  }

  async approve(id: string, reviewedBy: string) {
    const [loan] = await this.database`
      UPDATE loans
      SET status = 'approved', reviewed_by = ${reviewedBy}, reviewed_at = NOW(), updated_at = NOW()
      WHERE id = ${id}
        AND status = 'pending_review'
      RETURNING *
    `;

    return loan;
  }

  async reject(id: string, reviewedBy: string, reason: string) {
    const [loan] = await this.database`
      UPDATE loans
      SET status = 'rejected', decision_reason = ${reason}, reviewed_by = ${reviewedBy}, reviewed_at = NOW(), updated_at = NOW()
      WHERE id = ${id}
        AND status = 'pending_review'
      RETURNING *
    `;

    return loan;
  }

  async markAsPaidIfComplete(id: string) {
    const [loan] = await this.database`
      UPDATE loans
      SET status = 'paid', updated_at = NOW()
      WHERE id = ${id}
        AND status IN ('approved', 'auto_approved', 'active')
        AND EXISTS (
          SELECT 1
          FROM loan_installments
          WHERE loan_id = ${id}
        )
        AND NOT EXISTS (
          SELECT 1
          FROM loan_installments
          WHERE loan_id = ${id}
            AND status <> 'paid'
        )
      RETURNING *
    `;

    return loan;
  }
}
