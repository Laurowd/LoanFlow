import { LoanService } from "../services/loan-service.js";
export class LoanController {
    async create(request, reply) {
        const { amount, installments } = request.body;
        const { userId } = request.user; // extraído do token pelo middleware
        if (!amount || !installments) {
            return reply.status(400).send({ message: "Campos obrigatórios: amount, installments" });
        }
        try {
            const loanService = LoanService.make();
            const result = await loanService.createLoan({
                userId,
                amount,
                installments
            });
            return reply.status(201).send(result);
        }
        catch (error) {
            return reply.status(500).send({ message: "Internal Server Error", error: error.message });
        }
    }
}
//# sourceMappingURL=loan-controller.js.map