import { Module } from '@nestjs/common';
import { PersistenceModule } from '../persistence/persistence.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

@Module({
  imports: [PersistenceModule],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
