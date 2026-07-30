import bcrypt from 'bcrypt';
import { UserRepository, type CreateUserData } from '../repositories/user-repository.js';
import { AppError } from '../shared/errors.js';

export interface CreateUserRequest {
  name: string;
  email: string;
  password: string;
  cpf: string;
  monthlyIncome: number;
  creditScore: number;
}

interface UserRepositoryContract {
  create(data: CreateUserData): Promise<unknown>;
  findByEmail(email: string): Promise<unknown>;
  findByCpf(cpf: string): Promise<unknown>;
  findById(id: string): Promise<unknown>;
}

interface DatabaseError {
  code?: unknown;
  constraint?: unknown;
  constraint_name?: unknown;
}

function uniqueUserConflict(error: unknown) {
  if (!error || typeof error !== 'object' || (error as DatabaseError).code !== '23505') {
    return null;
  }

  const databaseError = error as DatabaseError;
  const constraint = String(
    databaseError.constraint_name ?? databaseError.constraint ?? '',
  ).toLowerCase();

  if (constraint.includes('cpf')) {
    return new AppError('CPF already registered', 409, 'CPF_ALREADY_REGISTERED');
  }

  if (constraint.includes('email')) {
    return new AppError('Email already registered', 409, 'EMAIL_ALREADY_REGISTERED');
  }

  return new AppError('User already registered', 409, 'USER_ALREADY_REGISTERED');
}

export class UserService {
  constructor(private readonly userRepository: UserRepositoryContract = new UserRepository()) {}

  async createUser(data: CreateUserRequest) {
    const email = data.email.trim().toLowerCase();
    const cpf = data.cpf.replace(/\D/g, '');
    const [existingEmail, existingCpf] = await Promise.all([
      this.userRepository.findByEmail(email),
      this.userRepository.findByCpf(cpf),
    ]);

    if (existingEmail) {
      throw new AppError('Email already registered', 409, 'EMAIL_ALREADY_REGISTERED');
    }

    if (existingCpf) {
      throw new AppError('CPF already registered', 409, 'CPF_ALREADY_REGISTERED');
    }

    const passwordHash = await bcrypt.hash(data.password, 10);

    try {
      return await this.userRepository.create({
        name: data.name.trim(),
        email,
        passwordHash,
        cpf,
        monthlyIncome: data.monthlyIncome,
        creditScore: data.creditScore,
        role: 'user',
      });
    } catch (error) {
      const conflict = uniqueUserConflict(error);

      if (conflict) {
        throw conflict;
      }

      throw error;
    }
  }

  async getProfile(userId: string) {
    const user = await this.userRepository.findById(userId);

    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    return user;
  }
}
