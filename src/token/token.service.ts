import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AppConfigService } from '../config/app-config.service.js';
import type { AccessToken, AccessTokenPayload } from './token.types.js';

/** Issues signed JWT access tokens (HS256, secret and lifetime from config). */
@Injectable()
export class TokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: AppConfigService,
  ) {}

  /** Signs an access token whose `sub` is the user's id. */
  async createAccessToken(userId: string): Promise<AccessToken> {
    const payload: AccessTokenPayload = { sub: userId };
    const token = await this.jwtService.signAsync(payload);

    return { token, expiresIn: this.config.jwtExpiresIn };
  }
}
