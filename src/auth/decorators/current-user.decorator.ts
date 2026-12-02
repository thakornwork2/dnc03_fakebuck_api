import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { PublicUser } from '../../user/user.types.js';
import type { AuthenticatedRequest } from '../auth.types.js';

/**
 * The signed-in user set by AuthGuard.
 *
 * @throws Error on a @Public() route, where AuthGuard sets no user. That is a
 * bug in our code, not the caller's fault, so it becomes a 500 (logged)
 * instead of a 401.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): PublicUser => {
    const { user } = context
      .switchToHttp()
      .getRequest<Partial<AuthenticatedRequest>>();
    if (!user) {
      throw new Error(
        '@CurrentUser() used on a route without a signed-in user',
      );
    }
    return user;
  },
);
