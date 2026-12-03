/** User fields that are safe to return to clients (never passwordHash). */
export interface PublicUser {
  id: string;
  email: string;
  displayName: string | null;
  bio: string | null;
  profileImageUrl: string | null;
  coverImageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * What other users see on a profile page. Smaller than PublicUser: no email
 * (privacy) and no updatedAt. The owner gets those from GET /auth/me.
 */
export type UserProfile = Pick<
  PublicUser,
  | 'id'
  | 'displayName'
  | 'bio'
  | 'profileImageUrl'
  | 'coverImageUrl'
  | 'createdAt'
>;

/** Which user picture: the profile picture or the cover. */
export type UserImageKind = 'profile' | 'cover';

/** Input for UserService.create. */
export interface CreateUserInput {
  email: string;
  /** Plain password; hashed before saving. */
  password: string;
  displayName?: string;
}

/** Input for UserRepository.create. */
export interface CreateUserData {
  email: string;
  passwordHash: string;
  displayName?: string;
}

/**
 * A user including the stored password hash. Only for verifying a password;
 * never return it to clients (strip passwordHash first).
 */
export interface UserCredentials extends PublicUser {
  passwordHash: string;
}
