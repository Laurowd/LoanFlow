import {
  LoanRepository,
  type AdminLoanPageOptions,
  type LoanPageOptions,
  type LoanStatus,
} from '../repositories/loan-repository.js';
import { UserRepository } from '../repositories/user-repository.js';
import { addMonthsToBusinessCivilDate, toBusinessCivilDate } from '../shared/civil-date.js';
import { AppError } from '../shared/errors.js';
import { validationLimits } from '../shared/validation.js';
import {
  automaticApprovalReason,
  evaluateLoanApproval,
  manualReviewReason,
} from './approval-service.js';

interface LoanTermsInput {
  amount: number;
  installments: number;
}

interface AuthenticatedLoanTerms extends LoanTermsInput {
  userId: string;
}

interface CreateLoanRequest extends AuthenticatedLoanTerms {
  idempotencyKey: string;
}

interface LoanListRequest {
  cursor?: string;
  limit?: number;
}

interface AdminLoanListRequest extends LoanListRequest {
  status?: string;
}

export const maxOpenLoansPerUser = 20;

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

export function toCivilDate(date: Date) {
  return toBusinessCivilDate(date);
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
    const installmentAmounts = splitAmountIntoInstallments(totalPayable, installments);
    const installmentValue = Math.max(...installmentAmounts);

    return {
      amount: amountInCents / 100,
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
        dueDate: addMonthsToBusinessCivilDate(today, index + 1),
        amount: installmentAmounts[index] ?? 0,
      };
    });
  }

  private normalizePageRequest({ cursor, limit }: LoanListRequest = {}): LoanPageOptions {
    const normalizedLimit = limit ?? validationLimits.pagination.defaultLimit;

    if (
      !Number.isInteger(normalizedLimit) ||
      normalizedLimit < 1 ||
      normalizedLimit > validationLimits.pagination.maximumLimit
    ) {
      throw new AppError('Invalid pagination parameters', 400, 'INVALID_PAGINATION');
    }

    return {
      limit: normalizedLimit,
      ...(cursor ? { cursor } : {}),
    };
  }

  private buildLoanPage(loans: unknown[], limit: number) {
    const hasNextPage = loans.length > limit;
    const pageLoans = hasNextPage ? loans.slice(0, limit) : loans;
    const lastLoan = pageLoans.at(-1) as { id?: unknown } | undefined;

    return {
      loans: pageLoans,
      nextCursor: hasNextPage && typeof lastLoan?.id === 'string' ? lastLoan.id : null,
    };
  }

  private async replayPersistedLoan(
    repository: LoanRepository,
    existingLoan: Record<string, unknown>,
    userId: string,
    requestedAmount: number,
    requestedInstallments: number,
  ) {
    const normalizedAmountInCents = Math.round(requestedAmount * 100);
    const sameRequest =
      Math.round(Number(existingLoan.amount) * 100) === normalizedAmountInCents &&
      Number(existingLoan.installments) === requestedInstallments;

    if (!sameRequest) {
      throw new AppError(
        'Idempotency key was already used with a different loan request',
        409,
        'IDEMPOTENCY_KEY_REUSED',
      );
    }

    const user = await this.getUserCreditProfile(userId);
    const currentStatus = String(existingLoan.status);
    const initiallyAutomatic =
      existingLoan.reviewed_by == null &&
      ['auto_approved', 'active', 'paid'].includes(currentStatus);
    const decisionStatus = initiallyAutomatic ? 'auto_approved' : 'pending_review';
    const storedReason =
      typeof existingLoan.decision_reason === 'string' ? existingLoan.decision_reason : null;
    const decision = {
      approved: initiallyAutomatic,
      status: decisionStatus,
      reason: initiallyAutomatic
        ? (storedReason ?? automaticApprovalReason)
        : currentStatus === 'rejected'
          ? manualReviewReason
          : (storedReason ?? manualReviewReason),
      incomeCommitment: Number(existingLoan.installment_value) / user.monthlyIncome,
    } as const;

    return {
      loan: existingLoan,
      installments: await repository.findInstallments(
        String(existingLoan.id),
        toBusinessCivilDate(this.now()),
      ),
      decision,
      replayed: true,
    };
  }

  private async throwLoanTransitionError(
    repository: LoanRepository,
    id: string,
    reviewerId: string,
  ): Promise<never> {
    const currentLoan = await repository.findById(id);

    if (!currentLoan) {
      throw new AppError('Loan not found', 404, 'LOAN_NOT_FOUND');
    }

    if (currentLoan.user_id === reviewerId) {
      throw new AppError(
        'Administrators cannot review their own loan requests',
        403,
        'LOAN_SELF_REVIEW_FORBIDDEN',
      );
    }

    throw new AppError('Only pending loans can be reviewed', 400, 'LOAN_NOT_PENDING');
  }

  async simulateLoan({ userId, amount, installments }: AuthenticatedLoanTerms) {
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

  async createLoan({ userId, idempotencyKey, amount, installments }: CreateLoanRequest) {
    return await this.loanRepository.withTransaction(async (repository) => {
      const lockedUser = await repository.lockUserForLoanCreation(userId);

      if (!lockedUser) {
        throw new AppError('User not found', 404, 'USER_NOT_FOUND');
      }

      const existingLoan = await repository.findByIdempotencyKey(userId, idempotencyKey);

      if (existingLoan) {
        return await this.replayPersistedLoan(
          repository,
          existingLoan,
          userId,
          amount,
          installments,
        );
      }

      const openLoanCount = await repository.countOpenByUserId(userId);

      if (openLoanCount >= maxOpenLoansPerUser) {
        throw new AppError('Open loan request limit reached', 409, 'OPEN_LOAN_LIMIT_REACHED');
      }

      const simulation = await this.simulateLoan({ userId, amount, installments });
      const loan = await repository.createLoan({
        userId,
        idempotencyKey,
        amount: simulation.amount,
        interestRate: simulation.interestRate,
        installments: simulation.installments,
        installmentValue: simulation.installmentValue,
        totalPayable: simulation.totalPayable,
        status: simulation.decision.status as LoanStatus,
        decisionReason: simulation.decision.reason,
      });

      if (!loan) {
        const concurrentlyCreatedLoan = await repository.findByIdempotencyKey(
          userId,
          idempotencyKey,
        );

        if (!concurrentlyCreatedLoan) {
          throw new AppError('Failed to create loan', 500, 'LOAN_CREATE_FAILED');
        }

        return await this.replayPersistedLoan(
          repository,
          concurrentlyCreatedLoan,
          userId,
          amount,
          installments,
        );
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
        replayed: false,
      };
    });
  }

  async listUserLoans(userId: string, request: LoanListRequest = {}) {
    const page = this.normalizePageRequest(request);
    const loans = await this.loanRepository.findByUserId(userId, page);
    return this.buildLoanPage(loans, page.limit);
  }

  async getLoanDetails(id: string, requester: { userId: string; role: 'user' | 'admin' }) {
    const loan = await this.loanRepository.findLoanWithUser(id);

    if (!loan) {
      throw new AppError('Loan not found', 404, 'LOAN_NOT_FOUND');
    }

    if (requester.role !== 'admin' && loan.user_id !== requester.userId) {
      throw new AppError('Loan access forbidden', 403, 'LOAN_FORBIDDEN');
    }

    const installments = await this.loanRepository.findInstallments(
      id,
      toBusinessCivilDate(this.now()),
    );

    return {
      loan,
      installments,
    };
  }

  async listLoansForAdmin(request: AdminLoanListRequest = {}) {
    const page = this.normalizePageRequest(request);
    const options: AdminLoanPageOptions = {
      ...page,
      ...(request.status ? { status: request.status } : {}),
    };
    const loans = await this.loanRepository.findAll(options);
    return this.buildLoanPage(loans, page.limit);
  }

  async approveLoan(id: string, adminId: string) {
    await this.loanRepository.withTransaction(async (repository) => {
      const loan = await repository.approve(id, adminId);

      if (!loan) {
        return await this.throwLoanTransitionError(repository, id, adminId);
      }

      await repository.createInstallments(
        this.buildInstallments(loan.id, Number(loan.installments), Number(loan.total_payable)),
      );
    });

    return await this.getLoanDetails(id, { userId: adminId, role: 'admin' });
  }

  async rejectLoan(id: string, adminId: string, reason: string) {
    const normalizedReason = reason.trim();

    if (
      [...normalizedReason].length < validationLimits.rejectionReason.minLength ||
      [...normalizedReason].length > validationLimits.rejectionReason.maxLength
    ) {
      throw new AppError('Rejection reason is required', 400, 'REJECTION_REASON_REQUIRED');
    }

    const loan = await this.loanRepository.reject(id, adminId, normalizedReason);

    if (!loan) {
      await this.throwLoanTransitionError(this.loanRepository, id, adminId);
    }

    return loan;
  }

  async markLoanAsPaidIfComplete(loanId: string) {
    const paidLoan = await this.loanRepository.markAsPaidIfComplete(loanId);
    return paidLoan ?? (await this.loanRepository.findById(loanId));
  }
}
