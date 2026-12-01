import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/app-config.module.js';
import { PersistenceModule } from './persistence/persistence.module.js';
import { AuthModule } from './auth/auth.module.js';

@Module({
  imports: [AppConfigModule, PersistenceModule, AuthModule],
  controllers: [],
  providers: [],
})
export class AppModule {}
