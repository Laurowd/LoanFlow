import { sql } from '../database/db.js';

export type LoanStatus = 'pending_review' | 'auto_approved' | 'approved' | 'rejected' | 'active' | 'paid';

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
  async createLoan(data: CreateLoanDTO) {
    const [loan] = await sql`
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

    return await sql`
      INSERT INTO loan_installments ${sql(dbInstallments)}
      ON CONFLICT (loan_id, installment_number) DO NOTHING
      RETURNING *
    `;
  }

  async findById(id: string) {
    const [loan] = await sql`
      SELECT * FROM loans WHERE id = ${id}
    `;

    return loan;
  }

  async findByUserId(userId: string) {
    return await sql`
      SELECT * FROM loans
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
    `;
  }

  async findInstallments(loanId: string) {
    return await sql`
      SELECT * FROM loan_installments
      WHERE loan_id = ${loanId}
      ORDER BY installment_number ASC
    `;
  }

  async findLoanWithUser(id: string) {
    const [loan] = await sql`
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
      return await sql`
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

    return await sql`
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
    const [loan] = await sql`
      UPDATE loans
      SET status = 'approved', reviewed_by = ${reviewedBy}, reviewed_at = NOW(), updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;

    return loan;
  }

  async reject(id: string, reviewedBy: string, reason: string) {
    const [loan] = await sql`
      UPDATE loans
      SET status = 'rejected', decision_reason = ${reason}, reviewed_by = ${reviewedBy}, reviewed_at = NOW(), updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;

    return loan;
  }

  async markAsPaid(id: string) {
    const [loan] = await sql`
      UPDATE loans
      SET status = 'paid', updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;

    return loan;
  }
}
