import { PaymentRepository } from '../repositories/payment-repository.js';
import { LoanRepository } from '../repositories/loan-repository.js';
import { AppError } from '../shared/errors.js';

export class PaymentService {
  constructor(
    private readonly paymentRepository = new PaymentRepository(),
    private readonly loanRepository = new LoanRepository(),
  ) {}

  async payInstallment(installmentId: string, userId: string) {
    return await this.paymentRepository.withTransaction(async (paymentRepository, database) => {
      const loanRepository = this.loanRepository.withDatabase(database);
      const installment = await paymentRepository.findInstallmentForUser(installmentId, userId, true);

      if (!installment) {
        throw new AppError('Installment not found', 404, 'INSTALLMENT_NOT_FOUND');
      }

      const isPayableLoan = ['approved', 'auto_approved', 'active'].includes(
        String(installment.loan_status),
      );
      const isPaidLoanRetry =
        installment.loan_status === 'paid' && installment.status === 'paid';

      if (!isPayableLoan && !isPaidLoanRetry) {
        throw new AppError(
          'Installments from this loan cannot be paid',
          409,
          'LOAN_NOT_PAYABLE',
        );
      }

      const paidInstallment =
        installment.status === 'paid'
          ? installment
          : await paymentRepository.markInstallmentPaidIfUnpaid(installmentId);

      if (!paidInstallment) {
        throw new AppError(
          'Installment is not in a payable state',
          409,
          'INSTALLMENT_NOT_PAYABLE',
        );
      }

      const createdPayment = await paymentRepository.createPayment(
        installmentId,
        Number(installment.amount),
      );
      const payment =
        createdPayment ?? (await paymentRepository.findByInstallmentId(installmentId));

      if (!payment) {
        throw new AppError('Failed to record payment', 500, 'PAYMENT_CREATE_FAILED');
      }

      const paidLoan = await loanRepository.markAsPaidIfComplete(installment.loan_id);
      const loan = paidLoan ?? (await loanRepository.findById(installment.loan_id));

      return {
        payment,
        installment: paidInstallment,
        loan,
      };
    });
  }
}
