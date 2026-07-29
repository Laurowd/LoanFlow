import type postgres from 'postgres';
import { sql } from '../database/db.js';
import type { DatabaseClient } from './loan-repository.js';

export class PaymentRepository {
  private readonly database: postgres.Sql;

  constructor(database: DatabaseClient = sql) {
    // postgres.js transaction clients are callable at runtime, but its published
    // TransactionSql type loses the call signature through Omit<Sql, ...>.
    this.database = database as unknown as postgres.Sql;
  }

  withDatabase(database: DatabaseClient) {
    return new PaymentRepository(database);
  }

  async withTransaction<T>(
    operation: (repository: PaymentRepository, database: postgres.TransactionSql) => Promise<T>,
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

  async findInstallmentForUser(installmentId: string, userId: string, lockForPayment = false) {
    if (lockForPayment) {
      const [installment] = await this.database`
        SELECT
          loan_installments.*,
          loans.user_id,
          loans.status AS loan_status
        FROM loan_installments
        INNER JOIN loans ON loans.id = loan_installments.loan_id
        WHERE loan_installments.id = ${installmentId}
          AND loans.user_id = ${userId}
        FOR UPDATE OF loan_installments, loans
      `;

      return installment;
    }

    const [installment] = await this.database`
      SELECT
        loan_installments.*,
        loans.user_id,
        loans.status AS loan_status
      FROM loan_installments
      INNER JOIN loans ON loans.id = loan_installments.loan_id
      WHERE loan_installments.id = ${installmentId}
        AND loans.user_id = ${userId}
    `;

    return installment;
  }

  async createPayment(installmentId: string, amount: number) {
    const [payment] = await this.database`
      INSERT INTO payments (installment_id, amount)
      VALUES (${installmentId}, ${amount})
      ON CONFLICT (installment_id) DO NOTHING
      RETURNING *
    `;

    return payment;
  }

  async findByInstallmentId(installmentId: string) {
    const [payment] = await this.database`
      SELECT *
      FROM payments
      WHERE installment_id = ${installmentId}
    `;

    return payment;
  }

  async markInstallmentPaidIfUnpaid(installmentId: string) {
    const [installment] = await this.database`
      UPDATE loan_installments
      SET status = 'paid', paid_at = NOW()
      WHERE id = ${installmentId}
        AND status IN ('pending', 'overdue')
      RETURNING *
    `;

    return installment;
  }
}
