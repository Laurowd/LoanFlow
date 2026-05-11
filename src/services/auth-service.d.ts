interface LoginRequest {
    email: string;
    password: string;
}
export declare class AuthService {
    login({ email, password }: LoginRequest): Promise<{
        token: string;
    }>;
}
export {};
//# sourceMappingURL=auth-service.d.ts.map