import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './env.schema.js';

@Injectable()
export class AppConfigService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  get nodeEnv(): Env['NODE_ENV'] {
    return this.config.get('NODE_ENV', { infer: true });
  }

  get port(): number {
    return this.config.get('PORT', { infer: true });
  }

  get databaseUrl(): string {
    return this.config.get('DATABASE_URL', { infer: true });
  }

  get jwtSecret(): string {
    return this.config.get('JWT_SECRET', { infer: true });
  }

  /** Access token lifetime in seconds. */
  get jwtExpiresIn(): number {
    return this.config.get('JWT_EXPIRES_IN', { infer: true });
  }

  /** Credentials for uploading images to Cloudinary. */
  get cloudinary(): {
    cloudName: string;
    apiKey: string;
    apiSecret: string;
  } {
    return {
      cloudName: this.config.get('CLOUDINARY_CLOUD_NAME', { infer: true }),
      apiKey: this.config.get('CLOUDINARY_API_KEY', { infer: true }),
      apiSecret: this.config.get('CLOUDINARY_API_SECRET', { infer: true }),
    };
  }

  get isProduction(): boolean {
    return this.nodeEnv === 'production';
  }
}
