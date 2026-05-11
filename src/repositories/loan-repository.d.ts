export interface CreateLoanDTO {
    userId: string;
    amount: number;
    interestRate: number;
    installments: number;
    totalPayable: number;
}
export interface CreateInstallmentDTO {
    loanId: string;
    installmentNumber: number;
    dueDate: Date;
    amount: number;
}
export declare class LoanRepository {
    createLoan(data: CreateLoanDTO): Promise<import("postgres").Row | undefined>;
    createInstallments(installments: CreateInstallmentDTO[]): Promise<import("postgres").RowList<import("postgres").Row[]>>;
    findById(id: string): Promise<import("postgres").Row | undefined>;
}
//# sourceMappingURL=loan-repository.d.ts.map