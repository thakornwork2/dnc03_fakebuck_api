import {
  ConflictException,
  Injectable,
  NotImplementedException,
  type OnModuleInit,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { ErrorCode } from '../common/errors/error-response.js';
import { HashService } from '../hash/hash.service.js';
import { UserService } from '../user/user.service.js';
import type { PublicUser } from '../user/user.types.js';
import type { LoginResult } from './auth.types.js';
import { InvalidCredentialsError } from './errors/invalid-credentials.error.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';

@Injectable()
export class AuthService implements OnModuleInit {
  /**
   * Hash of a random password, made with the same settings as real hashes.
   * Verified against when the email is unknown. Set in onModuleInit.
   */
  private dummyHash!: string;

  constructor(
    private readonly userService: UserService,
    private readonly hashService: HashService,
  ) {}

  /** Built at startup so even the first login has the usual response time. */
  async onModuleInit(): Promise<void> {
    this.dummyHash = await this.hashService.hash(
      randomBytes(32).toString('hex'),
    );
  }

  async register(input: RegisterDto): Promise<PublicUser> {
    if (await this.userService.existsByEmail(input.email)) {
      throw new ConflictException({
        code: ErrorCode.EMAIL_ALREADY_EXISTS,
        message: 'Email is already registered',
      });
    }

    return this.userService.create({
      email: input.email,
      password: input.password,
      displayName: input.displayName,
    });
  }

  /**
   * Returns the user when the email and password match.
   * @throws InvalidCredentialsError for an unknown email or a wrong password.
   */
  async verifyCredentials(
    email: string,
    password: string,
  ): Promise<PublicUser> {
    const found = await this.userService.findCredentialsByEmail(email);

    // Verify even when the email is unknown, so the response time does not
    // reveal which emails are registered.
    const hash = found?.passwordHash ?? this.dummyHash;
    const matches = await this.hashService.verify(hash, password);

    if (!found || !matches) {
      throw new InvalidCredentialsError();
    }
    // Strip the hash so it can never end up in a response.
    const { passwordHash: _passwordHash, ...user } = found;
    return user;
  }

  /** @throws InvalidCredentialsError for an unknown email or a wrong password. */
  async login(input: LoginDto): Promise<LoginResult> {
    await this.verifyCredentials(input.email, input.password);

    // TODO: issue an access token for the verified user and return
    // { accessToken, tokenType, expiresIn, user } once the token format is
    // decided (docs/api/auth-login.md, "Open decisions").
    throw new NotImplementedException({
      code: ErrorCode.NOT_IMPLEMENTED,
      message: 'Access tokens are not implemented yet',
    });
  }
}
