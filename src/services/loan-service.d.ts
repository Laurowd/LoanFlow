import { LoanRepository } from "../repositories/loan-repository.js";
interface CreateLoanRequest {
    userId: string;
    amount: number;
    installments: number;
}
export declare class LoanService {
    private loanRepository;
    constructor(loanRepository: LoanRepository);
    static make(): LoanService;
    createLoan({ userId, amount, installments }: CreateLoanRequest): Promise<{
        loan: import("postgres").Row;
        details: string;
    }>;
}
export {};
//# sourceMappingURL=loan-service.d.ts.map