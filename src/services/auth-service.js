import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { sql } from '../database/db.js';
export class AuthService {
    async login({ email, password }) {
        // 1. Busca o usuário pelo email no banco
        const [user] = await sql `
      SELECT * FROM users WHERE email = ${email}
    `;
        // 2. Se não encontrou nenhum usuário com esse email, nega o acesso
        if (!user) {
            throw new Error('Credenciais inválidas');
        }
        // 3. Compara a senha enviada com o hash salvo no banco
        // bcrypt.compare() retorna true se bater, false se não
        const passwordMatch = await bcrypt.compare(password, user.password_hash);
        if (!passwordMatch) {
            throw new Error('Credenciais inválidas');
        }
        // 4. Gera o token JWT com o userId no payload
        const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' } // token válido por 7 dias
        );
        return { token };
    }
}
//# sourceMappingURL=auth-service.js.map