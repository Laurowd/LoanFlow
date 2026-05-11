import bcrypt from 'bcrypt';
import { UserRepository } from '../repositories/user-repository.js';
import { AppError } from '../shared/errors.js';

export interface CreateUserRequest {
  name: string;
  email: string;
  password: string;
  cpf: string;
  monthlyIncome: number;
  creditScore: number;
  role?: 'user' | 'admin';
}

export class UserService {
  constructor(private readonly userRepository = new UserRepository()) {}

  async createUser(data: CreateUserRequest) {
    const existingUser = await this.userRepository.findByEmail(data.email);

    if (existingUser) {
      throw new AppError('Email already registered', 409, 'EMAIL_ALREADY_REGISTERED');
    }

    const passwordHash = await bcrypt.hash(data.password, 10);

    return await this.userRepository.create({
      name: data.name,
      email: data.email,
      passwordHash,
      cpf: data.cpf,
      monthlyIncome: data.monthlyIncome,
      creditScore: data.creditScore,
      role: data.role ?? 'user',
    });
  }

  async getProfile(userId: string) {
    const user = await this.userRepository.findById(userId);

    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    return user;
  }
}
