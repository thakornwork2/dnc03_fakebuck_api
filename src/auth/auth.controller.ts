import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import {
  type RegisterInput,
  registerSchema,
} from './schemas/register.schema.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body({ schema: registerSchema }) body: RegisterInput) {
    return this.authService.register(body);
  }
}
