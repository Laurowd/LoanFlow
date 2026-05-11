import type { FastifyRequest, FastifyReply } from 'fastify';
interface LoginBody {
    email: string;
    password: string;
}
export declare class AuthController {
    login(request: FastifyRequest<{
        Body: LoginBody;
    }>, reply: FastifyReply): Promise<never>;
}
export {};
//# sourceMappingURL=auth-controller.d.ts.map