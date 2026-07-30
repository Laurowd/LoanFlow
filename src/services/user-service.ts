import bcrypt from 'bcrypt';
import { UserRepository, type CreateUserData } from '../repositories/user-repository.js';
import { AppError } from '../shared/errors.js';
import { isBcryptPasswordLengthSupported } from '../shared/password.js';
import { validationLimits } from '../shared/validation.js';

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
}

function uniqueUserConflict(error: unknown) {
  if (!error || typeof error !== 'object' || (error as DatabaseError).code !== '23505') {
    return null;
  }

  return new AppError('Account already registered', 409, 'USER_ALREADY_REGISTERED');
}

function codePointLength(value: string) {
  return [...value].length;
}

export class UserService {
  constructor(private readonly userRepository: UserRepositoryContract = new UserRepository()) {}

  async createUser(data: CreateUserRequest) {
    const name = data.name.trim();
    const email = data.email.trim().toLowerCase();
    const cpf = data.cpf.replace(/\D/g, '');
    const validNormalizedInput =
      codePointLength(name) >= validationLimits.name.minLength &&
      codePointLength(name) <= validationLimits.name.maxLength &&
      cpf.length === 11 &&
      data.password.length >= validationLimits.password.minLength &&
      isBcryptPasswordLengthSupported(data.password);

    if (!validNormalizedInput) {
      throw new AppError('Invalid user payload', 400, 'INVALID_USER_PAYLOAD');
    }

    const [existingEmail, existingCpf] = await Promise.all([
      this.userRepository.findByEmail(email),
      this.userRepository.findByCpf(cpf),
    ]);

    if (existingEmail || existingCpf) {
      throw new AppError('Account already registered', 409, 'USER_ALREADY_REGISTERED');
    }

    const passwordHash = await bcrypt.hash(data.password, 10);

    try {
      return await this.userRepository.create({
        name,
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
