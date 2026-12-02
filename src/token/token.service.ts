import { Injectable } from '@nestjs/common';
import { JsonWebTokenError, JwtService } from '@nestjs/jwt';
import { z } from 'zod';
import { AppConfigService } from '../config/app-config.service.js';
import type { AccessToken, AccessTokenPayload } from './token.types.js';

/** Issues and verifies JWT access tokens (HS256, secret and lifetime from config). */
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

  /**
   * Returns the token's payload, or null when the token is not valid: bad
   * signature, an algorithm other than HS256, expired, malformed, or `sub` is
   * not a UUID (users.id is a uuid column; another value would fail the query).
   */
  async verifyAccessToken(token: string): Promise<AccessTokenPayload | null> {
    let payload: unknown;
    try {
      // Algorithms are limited to HS256 by verifyOptions in TokenModule.
      payload = await this.jwtService.verifyAsync<object>(token);
    } catch (error) {
      // TokenExpiredError and NotBeforeError extend JsonWebTokenError.
      if (error instanceof JsonWebTokenError) return null;
      throw error;
    }

    const parsed = accessTokenPayloadSchema.safeParse(payload);
    return parsed.success ? { sub: parsed.data.sub } : null;
  }
}

const accessTokenPayloadSchema = z.object({ sub: z.uuid() });
