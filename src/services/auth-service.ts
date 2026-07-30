import bcrypt from 'bcrypt';
import { SecurityConfigurationError, validateJwtSecret } from '../config/security-config.js';
import { UserRepository, type AuthenticationUserRecord } from '../repositories/user-repository.js';
import { signAccessToken } from '../shared/access-token.js';
import { AppError } from '../shared/errors.js';
import { isBcryptPasswordLengthSupported } from '../shared/password.js';

interface LoginRequest {
  email: string;
  password: string;
}

const invalidCredentialsPasswordHash =
  '$2b$10$UjD34GIr7vOwuwA/B1r1T.DGLXRPhP0hefXyYNLYOsTENVXFo8U8C';

export interface AuthenticationUserRepository {
  findByEmail(email: string): Promise<AuthenticationUserRecord | undefined>;
}

interface AuthServiceDependencies {
  comparePassword?: (password: string, passwordHash: string) => Promise<boolean>;
  getJwtSecret?: () => string | undefined;
}

export class AuthService {
  private readonly comparePassword: (password: string, passwordHash: string) => Promise<boolean>;
  private readonly getJwtSecret: () => string | undefined;

  constructor(
    private readonly userRepository: AuthenticationUserRepository = new UserRepository(),
    dependencies: AuthServiceDependencies = {},
  ) {
    this.comparePassword =
      dependencies.comparePassword ??
      ((password, passwordHash) => bcrypt.compare(password, passwordHash));
    this.getJwtSecret = dependencies.getJwtSecret ?? (() => process.env.JWT_SECRET);
  }

  async login({ email, password }: LoginRequest) {
    if (!isBcryptPasswordLengthSupported(password)) {
      throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
    }

    const user = await this.userRepository.findByEmail(email.trim().toLowerCase());
    const passwordMatch = await this.comparePassword(
      password,
      user?.password_hash ?? invalidCredentialsPasswordHash,
    );

    if (!user || !passwordMatch) {
      throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
    }

    let secret: string;

    try {
      secret = validateJwtSecret(this.getJwtSecret());
    } catch (error) {
      if (error instanceof SecurityConfigurationError) {
        throw new AppError(error.message, 500, error.code);
      }

      throw error;
    }

    const token = signAccessToken(user.id, secret);

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }
}
