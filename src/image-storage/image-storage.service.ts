import { Injectable, Logger } from '@nestjs/common';
import {
  v2 as cloudinary,
  type UploadApiErrorResponse,
  type UploadApiResponse,
} from 'cloudinary';
import { AppConfigService } from '../config/app-config.service.js';
import { ImageUploadFailedError } from './errors/image-upload-failed.error.js';
import { InvalidImageError } from './errors/invalid-image.error.js';
import type {
  UploadedImage,
  UploadImageOptions,
} from './image-storage.types.js';

/**
 * The only place that talks to Cloudinary.
 *
 * Credentials are passed with every call instead of the SDK's global
 * `cloudinary.config()`, so nothing else in the process shares or changes them.
 */
@Injectable()
export class ImageStorageService {
  private readonly logger = new Logger(ImageStorageService.name);

  constructor(private readonly config: AppConfigService) {}

  /**
   * Uploads an image from memory. With the same `publicId` the old image is
   * replaced (`overwrite`) and cached copies on the CDN are cleared
   * (`invalidate`).
   * @throws InvalidImageError when Cloudinary cannot read the file as an image
   * (it answers 400).
   * @throws ImageUploadFailedError for any other failure (network, timeout,
   * credentials, 5xx). The cause is logged here; clients never see it.
   */
  upload(buffer: Buffer, options: UploadImageOptions): Promise<UploadedImage> {
    const { cloudName, apiKey, apiSecret } = this.config.cloudinary;

    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          cloud_name: cloudName,
          api_key: apiKey,
          api_secret: apiSecret,
          public_id: options.publicId,
          resource_type: 'image',
          overwrite: true,
          invalidate: true,
          transformation: options.transformation,
        },
        (
          error: UploadApiErrorResponse | undefined,
          result: UploadApiResponse | undefined,
        ) => {
          if (error || !result) {
            reject(this.toUploadError(error));
            return;
          }
          resolve({ secureUrl: result.secure_url });
        },
      );
      stream.end(buffer);
    });
  }

  private toUploadError(
    error: UploadApiErrorResponse | undefined,
  ): InvalidImageError | ImageUploadFailedError {
    if (error?.http_code === 400) {
      return new InvalidImageError({ cause: error });
    }
    // Only the status and Cloudinary's message: the request options (with the
    // credentials) are never logged.
    this.logger.error(
      `Cloudinary upload failed (http_code ${error?.http_code ?? 'none'}): ${
        error?.message ?? 'no result'
      }`,
    );
    return new ImageUploadFailedError({ cause: error });
  }
}
