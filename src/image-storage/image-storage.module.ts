import { Module } from '@nestjs/common';
import { AppConfigModule } from '../config/app-config.module.js';
import { ImageStorageService } from './image-storage.service.js';

@Module({
  imports: [AppConfigModule],
  providers: [ImageStorageService],
  exports: [ImageStorageService],
})
export class ImageStorageModule {}
