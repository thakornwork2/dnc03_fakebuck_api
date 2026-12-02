import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import type { DataResponse } from '../common/responses/data-response.js';
import type { PublicUser } from '../user/user.types.js';
import { AuthService } from './auth.service.js';
import type { LoginResult } from './auth.types.js';
import { type LoginDto, loginSchema } from './dto/login.dto.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';
import { type RegisterDto, registerSchema } from './dto/register.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  async register(
    @Body({ schema: registerSchema }) body: RegisterDto,
  ): Promise<DataResponse<PublicUser>> {
    const user = await this.authService.register(body);
    return { data: user };
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body({ schema: loginSchema }) body: LoginDto,
  ): Promise<DataResponse<LoginResult>> {
    const result = await this.authService.login(body);
    return { data: result };
  }

  /** The user who owns the access token. Protected by the global AuthGuard. */
  @Get('me')
  // Personal data that depends on the token: never cache it.
  @Header('Cache-Control', 'no-store')
  me(@CurrentUser() user: PublicUser): DataResponse<PublicUser> {
    return { data: user };
  }
}
