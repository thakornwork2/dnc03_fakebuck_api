import { Injectable } from '@nestjs/common';
import { Prisma } from '../persistence/generated/prisma/client.js';
import { PrismaService } from '../persistence/prisma.service.js';
import { EmailAlreadyExistsError } from './errors/email-already-exists.error.js';
import { UserNotFoundError } from './errors/user-not-found.error.js';
import type {
  CreateUserData,
  PublicUser,
  UserCredentials,
  UserImageKind,
  UserProfile,
} from './user.types.js';

/** Selects exactly the PublicUser fields. */
const publicUserSelect = {
  id: true,
  email: true,
  displayName: true,
  bio: true,
  profileImageUrl: true,
  coverImageUrl: true,
  createdAt: true,
  updatedAt: true,
} as const;

/** Selects exactly the UserProfile fields. */
const userProfileSelect = {
  id: true,
  displayName: true,
  bio: true,
  profileImageUrl: true,
  coverImageUrl: true,
  createdAt: true,
} as const;

/** The only place that talks to Prisma for users. */
@Injectable()
export class UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async existsByEmail(email: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    return user !== null;
  }

  async findById(id: string): Promise<PublicUser | null> {
    return this.prisma.user.findUnique({
      where: { id },
      select: publicUserSelect,
    });
  }

  /** `id` must be a UUID: users.id is a uuid column, so any other value fails the query. */
  async findProfileById(id: string): Promise<UserProfile | null> {
    return this.prisma.user.findUnique({
      where: { id },
      select: userProfileSelect,
    });
  }

  async findCredentialsByEmail(email: string): Promise<UserCredentials | null> {
    return this.prisma.user.findUnique({
      where: { email },
      select: { ...publicUserSelect, passwordHash: true },
    });
  }

  /**
   * Saves a new picture URL in the column for `kind` and returns the updated user.
   * @throws UserNotFoundError when the user no longer exists (e.g. deleted
   * after the token was checked).
   */
  async updateImageUrl(
    id: string,
    kind: UserImageKind,
    url: string,
  ): Promise<PublicUser> {
    const data =
      kind === 'profile' ? { profileImageUrl: url } : { coverImageUrl: url };
    try {
      return await this.prisma.user.update({
        where: { id },
        data,
        select: publicUserSelect,
      });
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw new UserNotFoundError();
      }
      throw error;
    }
  }

  /** @throws EmailAlreadyExistsError when the email is already registered. */
  async create(data: CreateUserData): Promise<PublicUser> {
    try {
      return await this.prisma.user.create({
        data: {
          email: data.email,
          passwordHash: data.passwordHash,
          displayName: data.displayName ?? null,
        },
        select: publicUserSelect,
      });
    } catch (error) {
      if (isUniqueViolation(error, USERS_EMAIL_UNIQUE)) {
        throw new EmailAlreadyExistsError();
      }
      throw error;
    }
  }
}

/** Unique index on users.email (Prisma's default name: <table>_<column>_key). */
const USERS_EMAIL_UNIQUE = 'users_email_key';

/**
 * Prisma P2002 = unique constraint violation. With a driver adapter (adapter-pg)
 * the index name is in meta.driverAdapterError.cause.constraint.index.
 */
function isUniqueViolation(error: unknown, index: string): boolean {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== 'P2002'
  ) {
    return false;
  }
  const meta = error.meta as
    | { driverAdapterError?: { cause?: { constraint?: { index?: string } } } }
    | undefined;
  return meta?.driverAdapterError?.cause?.constraint?.index === index;
}

/** Prisma P2025 = the record to update or delete was not found. */
function isRecordNotFound(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2025'
  );
}
