import { ConflictException, Injectable } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-response.js';
import { UserService } from '../user/user.service.js';
import type { PublicUser } from '../user/user.types.js';
import type { RegisterDto } from './dto/register.dto.js';

@Injectable()
export class AuthService {
  constructor(private readonly userService: UserService) {}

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
}
