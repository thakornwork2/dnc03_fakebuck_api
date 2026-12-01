import { Module } from '@nestjs/common';
import { HashModule } from '../hash/hash.module.js';
import { UserModule } from '../user/user.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

@Module({
  imports: [UserModule, HashModule],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
