import { sql } from '../database/db.js';
export class LoanRepository {
    async createLoan(data) {
        const [loan] = await sql `
      INSERT INTO loans (
        user_id,
        amount,
        interest_rate,
        installments,
        total_payable,
        status
      ) VALUES (
        ${data.userId},
        ${data.amount},
        ${data.interestRate},
        ${data.installments},
        ${data.totalPayable},
        'pending'
      )
      RETURNING *
    `;
        return loan;
    }
    async createInstallments(installments) {
        const dbInstallments = installments.map(inst => ({
            loan_id: inst.loanId,
            installment_number: inst.installmentNumber,
            due_date: inst.dueDate,
            amount: inst.amount,
            status: 'pending'
        }));
        return await sql `
      INSERT INTO loan_installments ${sql(dbInstallments)}
      RETURNING *
    `;
    }
    async findById(id) {
        const [loan] = await sql `
      SELECT * FROM loans WHERE id = ${id}
    `;
        return loan;
    }
}
//# sourceMappingURL=loan-repository.js.map