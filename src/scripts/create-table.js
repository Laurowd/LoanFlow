import { sql } from "../database/db.js";
async function createTables() {
    await sql `CREATE EXTENSION IF NOT EXISTS "pgcrypto";`;
    await sql `DROP TABLE IF EXISTS payments;`;
    await sql `DROP TABLE IF EXISTS loan_installments;`;
    await sql `DROP TABLE IF EXISTS loans;`;
    await sql `DROP TABLE IF EXISTS users;`;
    await sql `DROP TYPE IF EXISTS loan_status;`;
    await sql `DROP TYPE IF EXISTS installment_status;`;
    await sql `
    CREATE TYPE loan_status AS ENUM (
      'pending',
      'approved',
      'active',
      'rejected',
      'paid',
      'overdue',
      'cancelled'
    );
  `;
    await sql `
    CREATE TYPE installment_status AS ENUM (
      'pending',
      'paid',
      'overdue',
      'cancelled'
    );
  `;
    await sql `
    CREATE TABLE users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(100) NOT NULL,
      email VARCHAR(150) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'user',
      created_at TIMESTAMP DEFAULT NOW()
    );
  `;
    await sql `
    CREATE TABLE loans (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount NUMERIC(12,2) NOT NULL,
      interest_rate NUMERIC(5,2) NOT NULL,
      installments INTEGER NOT NULL,
      total_payable NUMERIC(12,2) NOT NULL,
      status loan_status NOT NULL DEFAULT 'pending',
      start_date TIMESTAMP,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `;
    await sql `
    CREATE TABLE loan_installments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      loan_id UUID NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
      installment_number INTEGER NOT NULL,
      due_date TIMESTAMP NOT NULL,
      amount NUMERIC(12,2) NOT NULL,
      status installment_status NOT NULL DEFAULT 'pending',
      created_at TIMESTAMP DEFAULT NOW()
    );
  `;
    await sql `
    CREATE TABLE payments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      installment_id UUID NOT NULL REFERENCES loan_installments(id) ON DELETE CASCADE,
      amount NUMERIC(12,2) NOT NULL,
      paid_at TIMESTAMP DEFAULT NOW()
    );
  `;
    console.log("Tabelas criadas com sucesso!");
    process.exit();
}
createTables();
//# sourceMappingURL=create-table.js.map