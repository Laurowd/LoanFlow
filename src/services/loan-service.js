import { LoanRepository } from "../repositories/loan-repository.js";
export class LoanService {
    loanRepository;
    constructor(loanRepository) {
        this.loanRepository = loanRepository;
    }
    static make() {
        return new LoanService(new LoanRepository());
    }
    async createLoan({ userId, amount, installments }) {
        // 1. Definição da Regra de Negócio: Taxa fixa de 5% (0.05)
        const INTEREST_RATE = 0.05;
        // 2. Cálculo Financeiro
        // Total = Valor solicitado + 5%
        const totalPayable = amount * (1 + INTEREST_RATE);
        // Valor de cada parcela
        // Ex: 1050 / 10 = 105.00
        // toFixed(2) garante 2 casas decimais, mas retorna string, então convertemos de volta pra number
        const installmentValue = Number((totalPayable / installments).toFixed(2));
        // 3. Salvar o "Cabeçalho" do empréstimo no banco
        const loan = await this.loanRepository.createLoan({
            userId,
            amount,
            interestRate: INTEREST_RATE * 100, // Salvando como 5% no banco
            installments,
            totalPayable
        });
        if (!loan) {
            throw new Error("Failed to create loan");
        }
        // 4. Mágica das Parcelas: Gerar as datas automaticamente
        const installmentsData = [];
        const today = new Date();
        for (let i = 1; i <= installments; i++) {
            const dueDate = new Date(today);
            // Adiciona 'i' meses na data de hoje
            // Mês 0 = Janeiro no JS. 
            // Se hoje é Fev (1), i=1 vira Março (2).
            dueDate.setMonth(today.getMonth() + i);
            installmentsData.push({
                loanId: loan.id,
                installmentNumber: i,
                dueDate: dueDate,
                amount: installmentValue
            });
        }
        // 5. Salva todas as parcelas geradas no banco
        await this.loanRepository.createInstallments(installmentsData);
        return {
            loan,
            details: "Empréstimo criado e parcelas geradas com sucesso."
        };
    }
}
//# sourceMappingURL=loan-service.js.map