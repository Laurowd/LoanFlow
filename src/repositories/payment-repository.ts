import { sql } from '../database/db.js';

export class PaymentRepository {
  async findInstallmentForUser(installmentId: string, userId: string) {
    const [installment] = await sql`
      SELECT loan_installments.*, loans.user_id
      FROM loan_installments
      INNER JOIN loans ON loans.id = loan_installments.loan_id
      WHERE loan_installments.id = ${installmentId}
        AND loans.user_id = ${userId}
    `;

    return installment;
  }

  async createPayment(installmentId: string, amount: number) {
    const [payment] = await sql`
      INSERT INTO payments (installment_id, amount)
      VALUES (${installmentId}, ${amount})
      RETURNING *
    `;

    return payment;
  }

  async markInstallmentPaid(installmentId: string) {
    const [installment] = await sql`
      UPDATE loan_installments
      SET status = 'paid', paid_at = NOW()
      WHERE id = ${installmentId}
      RETURNING *
    `;

    return installment;
  }
}
