import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { HashModule } from '../hash/hash.module.js';
import { TokenModule } from '../token/token.module.js';
import { UserModule } from '../user/user.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthGuard } from './guards/auth.guard.js';

@Module({
  imports: [UserModule, HashModule, TokenModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    // Every route in the app needs an access token unless marked @Public().
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AuthModule {}
