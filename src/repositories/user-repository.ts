import { sql } from '../database/db.js';

export interface CreateUserData {
  name: string;
  email: string;
  passwordHash: string;
  cpf: string;
  monthlyIncome: number;
  creditScore: number;
  role: 'user' | 'admin';
}

export class UserRepository {
  async create(data: CreateUserData) {
    const [user] = await sql`
      INSERT INTO users (
        name,
        email,
        password_hash,
        cpf,
        monthly_income,
        credit_score,
        role
      ) VALUES (
        ${data.name},
        ${data.email},
        ${data.passwordHash},
        ${data.cpf},
        ${data.monthlyIncome},
        ${data.creditScore},
        ${data.role}
      )
      RETURNING id, name, email, cpf, monthly_income, credit_score, role, created_at
    `;

    return user;
  }

  async findByEmail(email: string) {
    const [user] = await sql`
      SELECT * FROM users WHERE email = ${email}
    `;

    return user;
  }

  async findByCpf(cpf: string) {
    const [user] = await sql`
      SELECT id FROM users WHERE cpf = ${cpf}
    `;

    return user;
  }

  async findById(id: string) {
    const [user] = await sql`
      SELECT id, name, email, cpf, monthly_income, credit_score, role, created_at
      FROM users
      WHERE id = ${id}
    `;

    return user;
  }
}
