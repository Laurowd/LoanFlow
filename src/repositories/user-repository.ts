import { sql } from '../database/db.js';

export type UserRole = 'user' | 'admin';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  cpf: string;
  monthly_income: number | string;
  credit_score: number;
  role: UserRole;
  created_at: Date | string;
}

export interface AuthenticationUserRecord extends UserRecord {
  password_hash: string;
}

export interface CreateUserData {
  name: string;
  email: string;
  passwordHash: string;
  cpf: string;
  monthlyIncome: number;
  creditScore: number;
  role: UserRole;
}

export class UserRepository {
  async create(data: CreateUserData): Promise<UserRecord> {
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

    return user as UserRecord;
  }

  async findByEmail(email: string): Promise<AuthenticationUserRecord | undefined> {
    const [user] = await sql`
      SELECT * FROM users WHERE email = ${email}
    `;

    return user as AuthenticationUserRecord | undefined;
  }

  async findByCpf(cpf: string) {
    const [user] = await sql`
      SELECT id FROM users WHERE cpf = ${cpf}
    `;

    return user;
  }

  async findById(id: string): Promise<UserRecord | undefined> {
    const [user] = await sql`
      SELECT id, name, email, cpf, monthly_income, credit_score, role, created_at
      FROM users
      WHERE id = ${id}
    `;

    return user as UserRecord | undefined;
  }
}
