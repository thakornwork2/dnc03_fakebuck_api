import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { HashService } from '../hash/hash.service.js';
import { UserNotFoundError } from './errors/user-not-found.error.js';
import { UserRepository } from './user.repository.js';
import type {
  CreateUserInput,
  PublicUser,
  UserCredentials,
  UserProfile,
} from './user.types.js';

const uuidSchema = z.uuid();

@Injectable()
export class UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly hashService: HashService,
  ) {}

  existsByEmail(email: string): Promise<boolean> {
    return this.userRepository.existsByEmail(email);
  }

  findById(id: string): Promise<PublicUser | null> {
    return this.userRepository.findById(id);
  }

  /**
   * A user's public profile.
   * @throws UserNotFoundError when no user has this id. A non-UUID id is
   * treated the same (no user can have it), and is never sent to the
   * database, where it would fail the uuid column.
   */
  async getProfileById(id: string): Promise<UserProfile> {
    const profile = uuidSchema.safeParse(id).success
      ? await this.userRepository.findProfileById(id)
      : null;
    if (!profile) {
      throw new UserNotFoundError();
    }
    return profile;
  }

  /** For verifying a password only; the hash must never reach a client. */
  findCredentialsByEmail(email: string): Promise<UserCredentials | null> {
    return this.userRepository.findCredentialsByEmail(email);
  }

  async create(input: CreateUserInput): Promise<PublicUser> {
    return this.userRepository.create({
      email: input.email,
      passwordHash: await this.hashService.hash(input.password),
      displayName: input.displayName,
    });
  }
}
