import bcrypt from 'bcrypt';
import type { DemoSeedConfig } from '../config/demo-config.js';
import {
  DemoSeedRepository,
  type DemoInstallmentData,
  type DemoLoanData,
  type DemoUserData,
  type SeededRecord,
} from '../repositories/demo-seed-repository.js';

export interface DemoSeedRepositoryContract {
  upsertUser(data: DemoUserData): Promise<SeededRecord>;
  upsertLoan(data: DemoLoanData): Promise<SeededRecord>;
  upsertInstallment(data: DemoInstallmentData): Promise<void>;
}

type PasswordHasher = (password: string) => Promise<string>;

const pendingLoanId = '10000000-0000-4000-8000-000000000001';
const activeLoanId = '10000000-0000-4000-8000-000000000002';

function futureDueDate(monthOffset: number) {
  const dueDate = new Date();
  dueDate.setUTCHours(12, 0, 0, 0);
  dueDate.setUTCDate(15);
  dueDate.setUTCMonth(dueDate.getUTCMonth() + monthOffset);
  return dueDate;
}

export class DemoSeedService {
  constructor(
    private readonly repository: DemoSeedRepositoryContract = new DemoSeedRepository(),
    private readonly hashPassword: PasswordHasher = (password) => bcrypt.hash(password, 10),
  ) {}

  async seed(config: DemoSeedConfig) {
    const [userPasswordHash, adminPasswordHash] = await Promise.all([
      this.hashPassword(config.userPassword),
      this.hashPassword(config.adminPassword),
    ]);

    const user = await this.repository.upsertUser({
      name: 'Cliente Demo',
      email: config.userEmail,
      passwordHash: userPasswordHash,
      cpf: '90000000001',
      monthlyIncome: 6500,
      creditScore: 760,
      role: 'user',
    });

    const admin = await this.repository.upsertUser({
      name: 'Administrador Demo',
      email: config.adminEmail,
      passwordHash: adminPasswordHash,
      cpf: '90000000002',
      monthlyIncome: 12000,
      creditScore: 900,
      role: 'admin',
    });

    await this.repository.upsertLoan({
      id: pendingLoanId,
      userId: user.id,
      amount: 9000,
      interestRate: 5,
      installments: 12,
      installmentValue: 787.5,
      totalPayable: 9450,
      status: 'pending_review',
      decisionReason: 'Valor acima do limite de aprovação automática.',
    });

    await this.repository.upsertLoan({
      id: activeLoanId,
      userId: user.id,
      amount: 4000,
      interestRate: 5,
      installments: 6,
      installmentValue: 700,
      totalPayable: 4200,
      status: 'active',
      decisionReason: 'Aprovado automaticamente pela política demonstrativa.',
    });

    await Promise.all(
      Array.from({ length: 6 }, (_, index) =>
        this.repository.upsertInstallment({
          loanId: activeLoanId,
          installmentNumber: index + 1,
          dueDate: futureDueDate(index + 1),
          amount: 700,
          status: 'pending',
        }),
      ),
    );

    return {
      user: { id: user.id, email: config.userEmail },
      admin: { id: admin.id, email: config.adminEmail },
      loans: 2,
      installments: 6,
    };
  }
}
