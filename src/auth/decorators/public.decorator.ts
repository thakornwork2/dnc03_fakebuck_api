import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Opens a route (or a whole controller) to callers without an access token.
 * Every other route needs one: AuthGuard is global (APP_GUARD in AuthModule).
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
