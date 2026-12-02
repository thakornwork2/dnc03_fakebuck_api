import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { ErrorCode } from '../../common/errors/error-response.js';
import { TokenService } from '../../token/token.service.js';
import { UserService } from '../../user/user.service.js';
import type { AuthenticatedRequest } from '../auth.types.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';

/**
 * Lets a request through only with a valid `Authorization: Bearer <token>`
 * whose user still exists, and puts that user on `request.user`.
 *
 * Global (APP_GUARD in AuthModule): every route needs a token unless it or
 * its controller has @Public().
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokenService: TokenService,
    private readonly userService: UserService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const http = context.switchToHttp();
    const request = http.getRequest<Request>();

    const token = readBearerToken(request);
    if (!token) {
      throw unauthorized(
        http.getResponse<Response>(),
        'Access token is required',
      );
    }

    const payload = await this.tokenService.verifyAccessToken(token);
    // Loaded on every request, so a deleted user is rejected at once.
    const user = payload && (await this.userService.findById(payload.sub));
    if (!user) {
      throw unauthorized(
        http.getResponse<Response>(),
        'Access token is invalid or expired',
      );
    }

    (request as AuthenticatedRequest).user = user;
    return true;
  }
}

/** The token from `Authorization: Bearer <token>` (scheme is case-insensitive). */
function readBearerToken(request: Request): string | null {
  const [scheme, token, ...rest] = (request.headers.authorization ?? '')
    .trim()
    .split(/\s+/);
  if (scheme?.toLowerCase() !== 'bearer' || !token || rest.length > 0) {
    return null;
  }
  return token;
}

/**
 * 401 in our error format. Sets `WWW-Authenticate: Bearer` (RFC 6750) here,
 * since the exception filter only writes the body and status.
 */
function unauthorized(response: Response, message: string) {
  response.setHeader('WWW-Authenticate', 'Bearer');
  return new UnauthorizedException({ code: ErrorCode.UNAUTHORIZED, message });
}
