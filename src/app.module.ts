import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/app-config.module.js';
import { PersistenceModule } from './persistence/persistence.module.js';

@Module({
  imports: [AppConfigModule, PersistenceModule],
  controllers: [],
  providers: [],
})
export class AppModule {}
