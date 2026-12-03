import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/app-config.module.js';
import { PersistenceModule } from './persistence/persistence.module.js';
import { AuthModule } from './auth/auth.module.js';
import { UserModule } from './user/user.module.js';
import { HashModule } from './hash/hash.module.js';
import { TokenModule } from './token/token.module.js';
import { ImageStorageModule } from './image-storage/image-storage.module.js';

@Module({
  imports: [
    AppConfigModule,
    PersistenceModule,
    AuthModule,
    UserModule,
    HashModule,
    TokenModule,
    ImageStorageModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
