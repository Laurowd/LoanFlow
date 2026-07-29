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

export function splitAmountIntoInstallments(totalPayable: number, installments: number) {
  const totalInCents = Math.round(totalPayable * 100);
  const regularInstallmentInCents = Math.round(totalInCents / installments);

  return Array.from({ length: installments }, (_, index) => {
    const isLastInstallment = index === installments - 1;
    const amountInCents = isLastInstallment
      ? totalInCents - regularInstallmentInCents * (installments - 1)
      : regularInstallmentInCents;

    return amountInCents / 100;
  });
}

export function addMonthsClamped(date: Date, months: number) {
  const result = new Date(date);
  const originalDay = result.getDate();

  result.setDate(1);
  result.setMonth(result.getMonth() + months);

  const lastDayOfTargetMonth = new Date(result);
  lastDayOfTargetMonth.setMonth(lastDayOfTargetMonth.getMonth() + 1, 0);
  result.setDate(Math.min(originalDay, lastDayOfTargetMonth.getDate()));

  return result;
}

export class LoanService {
  private readonly interestRate = 0.05;

  constructor(
    private readonly loanRepository = new LoanRepository(),
    private readonly userRepository = new UserRepository(),
    private readonly now: () => Date = () => new Date(),
  ) {}

  static make() {
    return new LoanService();
  }

  private calculateTerms({ amount, installments }: LoanTermsInput) {
    const amountInCents = Math.round(amount * 100);
    const totalPayableInCents = Math.round(amountInCents * (1 + this.interestRate));
    const totalPayable = totalPayableInCents / 100;
    const [installmentValue = 0] = splitAmountIntoInstallments(totalPayable, installments);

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

  private buildInstallments(loanId: string, installments: number, totalPayable: number) {
    const today = this.now();
    const installmentAmounts = splitAmountIntoInstallments(totalPayable, installments);

    return Array.from({ length: installments }, (_, index) => {
      return {
        loanId,
        installmentNumber: index + 1,
        dueDate: addMonthsClamped(today, index + 1),
        amount: installmentAmounts[index] ?? 0,
      };
    });
  }

  private async throwLoanTransitionError(repository: LoanRepository, id: string): Promise<never> {
    const currentLoan = await repository.findById(id);

    if (!currentLoan) {
      throw new AppError('Loan not found', 404, 'LOAN_NOT_FOUND');
    }

    throw new AppError('Only pending loans can be reviewed', 400, 'LOAN_NOT_PENDING');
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

    return await this.loanRepository.withTransaction(async (repository) => {
      const loan = await repository.createLoan({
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
        createdInstallments = await repository.createInstallments(
          this.buildInstallments(loan.id, installments, simulation.totalPayable),
        );
      }

      return {
        loan,
        installments: createdInstallments,
        decision: simulation.decision,
      };
    });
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
    await this.loanRepository.withTransaction(async (repository) => {
      const loan = await repository.approve(id, adminId);

      if (!loan) {
        return await this.throwLoanTransitionError(repository, id);
      }

      await repository.createInstallments(
        this.buildInstallments(loan.id, Number(loan.installments), Number(loan.total_payable)),
      );
    });

    return await this.getLoanDetails(id, { userId: adminId, role: 'admin' });
  }

  async rejectLoan(id: string, adminId: string, reason: string) {
    const loan = await this.loanRepository.reject(id, adminId, reason);

    if (!loan) {
      await this.throwLoanTransitionError(this.loanRepository, id);
    }

    return loan;
  }

  async markLoanAsPaidIfComplete(loanId: string) {
    const paidLoan = await this.loanRepository.markAsPaidIfComplete(loanId);
    return paidLoan ?? (await this.loanRepository.findById(loanId));
  }
}

