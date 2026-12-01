import { Injectable } from '@nestjs/common';
import type { RegisterInput } from './schemas/register.schema.js';

@Injectable()
export class AuthService {
  register(input: RegisterInput) {
    // TODO: hash password and save user to the database
    return { email: input.email, displayName: input.displayName ?? null };
  }
}
