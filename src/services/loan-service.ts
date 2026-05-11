import { LoanRepository, type LoanStatus } from '../repositories/loan-repository.js';
import { UserRepository } from '../repositories/user-repository.js';
import { AppError } from '../shared/errors.js';
import { evaluateLoanApproval } from './approval-service.js';

interface LoanTermsInput {
  amount: number;
  installments: number;
}

interface CreateLoanRequest extends LoanTermsInput {
  userId: string;
}

export class LoanService {
  private readonly interestRate = 0.05;

  constructor(
    private readonly loanRepository = new LoanRepository(),
    private readonly userRepository = new UserRepository(),
  ) {}

  static make() {
    return new LoanService();
  }

  private calculateTerms({ amount, installments }: LoanTermsInput) {
    const totalPayable = Number((amount * (1 + this.interestRate)).toFixed(2));
    const installmentValue = Number((totalPayable / installments).toFixed(2));

    return {
      amount,
      installments,
      interestRate: this.interestRate * 100,
      totalPayable,
      installmentValue,
    };
  }

  private async getUserCreditProfile(userId: string) {
    const user = await this.userRepository.findById(userId);

    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    return {
      monthlyIncome: Number(user.monthly_income),
      creditScore: Number(user.credit_score),
    };
  }

  private buildInstallments(loanId: string, installments: number, amount: number) {
    const today = new Date();

    return Array.from({ length: installments }, (_, index) => {
      const dueDate = new Date(today);
      dueDate.setMonth(today.getMonth() + index + 1);

      return {
        loanId,
        installmentNumber: index + 1,
        dueDate,
        amount,
      };
    });
  }

  async simulateLoan({ userId, amount, installments }: CreateLoanRequest) {
    const user = await this.getUserCreditProfile(userId);
    const terms = this.calculateTerms({ amount, installments });
    const decision = evaluateLoanApproval({
      amount,
      installmentValue: terms.installmentValue,
      monthlyIncome: user.monthlyIncome,
      creditScore: user.creditScore,
    });

    return {
      ...terms,
      decision,
    };
  }

  async createLoan({ userId, amount, installments }: CreateLoanRequest) {
    const simulation = await this.simulateLoan({ userId, amount, installments });

    const loan = await this.loanRepository.createLoan({
      userId,
      amount: simulation.amount,
      interestRate: simulation.interestRate,
      installments: simulation.installments,
      installmentValue: simulation.installmentValue,
      totalPayable: simulation.totalPayable,
      status: simulation.decision.status as LoanStatus,
      decisionReason: simulation.decision.reason,
    });

    if (!loan) {
      throw new AppError('Failed to create loan', 500, 'LOAN_CREATE_FAILED');
    }

    let createdInstallments: unknown[] = [];

    if (simulation.decision.status === 'auto_approved') {
      createdInstallments = await this.loanRepository.createInstallments(
        this.buildInstallments(loan.id, installments, simulation.installmentValue),
      );
    }

    return {
      loan,
      installments: createdInstallments,
      decision: simulation.decision,
    };
  }

  async listUserLoans(userId: string) {
    return await this.loanRepository.findByUserId(userId);
  }

  async getLoanDetails(id: string, requester: { userId: string; role: 'user' | 'admin' }) {
    const loan = await this.loanRepository.findLoanWithUser(id);

    if (!loan) {
      throw new AppError('Loan not found', 404, 'LOAN_NOT_FOUND');
    }

    if (requester.role !== 'admin' && loan.user_id !== requester.userId) {
      throw new AppError('Loan access forbidden', 403, 'LOAN_FORBIDDEN');
    }

    const installments = await this.loanRepository.findInstallments(id);

    return {
      loan,
      installments,
    };
  }

  async listLoansForAdmin(status?: string) {
    return await this.loanRepository.findAll(status);
  }

  async approveLoan(id: string, adminId: string) {
    const currentLoan = await this.loanRepository.findById(id);

    if (!currentLoan) {
      throw new AppError('Loan not found', 404, 'LOAN_NOT_FOUND');
    }

    if (currentLoan.status !== 'pending_review') {
      throw new AppError('Only pending loans can be approved', 400, 'LOAN_NOT_PENDING');
    }

    const loan = await this.loanRepository.approve(id, adminId);

    if (!loan) {
      throw new AppError('Failed to approve loan', 500, 'LOAN_APPROVE_FAILED');
    }

    await this.loanRepository.createInstallments(
      this.buildInstallments(loan.id, Number(loan.installments), Number(loan.installment_value)),
    );

    return await this.getLoanDetails(id, { userId: adminId, role: 'admin' });
  }

  async rejectLoan(id: string, adminId: string, reason: string) {
    const currentLoan = await this.loanRepository.findById(id);

    if (!currentLoan) {
      throw new AppError('Loan not found', 404, 'LOAN_NOT_FOUND');
    }

    if (currentLoan.status !== 'pending_review') {
      throw new AppError('Only pending loans can be rejected', 400, 'LOAN_NOT_PENDING');
    }

    return await this.loanRepository.reject(id, adminId, reason);
  }

  async markLoanAsPaidIfComplete(loanId: string) {
    const installments = await this.loanRepository.findInstallments(loanId);
    const allPaid = installments.length > 0 && installments.every((installment) => installment.status === 'paid');

    if (allPaid) {
      return await this.loanRepository.markAsPaid(loanId);
    }

    return await this.loanRepository.findById(loanId);
  }
}



