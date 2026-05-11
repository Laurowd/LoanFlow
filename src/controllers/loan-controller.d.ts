import type { FastifyReply, FastifyRequest } from "fastify";
interface CreateLoanBody {
    amount: number;
    installments: number;
}
export declare class LoanController {
    create(request: FastifyRequest<{
        Body: CreateLoanBody;
    }>, reply: FastifyReply): Promise<never>;
}
export {};
//# sourceMappingURL=loan-controller.d.ts.map