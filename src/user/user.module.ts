import { Module } from '@nestjs/common';
import { HashModule } from '../hash/hash.module.js';
import { ImageStorageModule } from '../image-storage/image-storage.module.js';
import { PersistenceModule } from '../persistence/persistence.module.js';
import { UserService } from './user.service.js';
import { UserRepository } from './user.repository.js';
import { UserController } from './user.controller.js';

@Module({
  imports: [PersistenceModule, HashModule, ImageStorageModule],
  providers: [UserService, UserRepository],
  exports: [UserService],
  controllers: [UserController],
})
export class UserModule {}
