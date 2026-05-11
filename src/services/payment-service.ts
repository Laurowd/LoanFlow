import { PaymentRepository } from '../repositories/payment-repository.js';
import { AppError } from '../shared/errors.js';
import { LoanService } from './loan-service.js';

export class PaymentService {
  constructor(
    private readonly paymentRepository = new PaymentRepository(),
    private readonly loanService = LoanService.make(),
  ) {}

  async payInstallment(installmentId: string, userId: string) {
    const installment = await this.paymentRepository.findInstallmentForUser(installmentId, userId);

    if (!installment) {
      throw new AppError('Installment not found', 404, 'INSTALLMENT_NOT_FOUND');
    }

    if (installment.status === 'paid') {
      throw new AppError('Installment already paid', 400, 'INSTALLMENT_ALREADY_PAID');
    }

    const payment = await this.paymentRepository.createPayment(installmentId, Number(installment.amount));
    const paidInstallment = await this.paymentRepository.markInstallmentPaid(installmentId);
    const loan = await this.loanService.markLoanAsPaidIfComplete(installment.loan_id);

    return {
      payment,
      installment: paidInstallment,
      loan,
    };
  }
}
