import { ConflictException, Injectable } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-response.js';
import { PrismaService } from '../persistence/prisma.service.js';
import type { RegisterDto } from './dto/register.dto.js';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(input: RegisterDto) {
    await this.ensureEmailAvailable(input.email);

    // TODO: hash password and save user to the database
    return { email: input.email, displayName: input.displayName ?? null };
  }

  private async ensureEmailAvailable(email: string): Promise<void> {
    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException({
        code: ErrorCode.EMAIL_ALREADY_EXISTS,
        message: 'Email is already registered',
      });
    }
  }
}
