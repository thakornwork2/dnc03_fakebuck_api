import type { Request } from 'express';
import type { PublicUser } from '../user/user.types.js';

/** Body of a successful POST /auth/login (inside `data`). */
export interface LoginResult {
  accessToken: string;
  tokenType: 'Bearer';
  /** Seconds until accessToken expires. */
  expiresIn: number;
  user: PublicUser;
}

/** A request that passed AuthGuard. */
export interface AuthenticatedRequest extends Request {
  user: PublicUser;
}
