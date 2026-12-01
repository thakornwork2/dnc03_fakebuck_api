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
