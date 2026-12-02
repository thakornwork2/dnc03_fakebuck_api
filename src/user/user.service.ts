import { Injectable } from '@nestjs/common';
import { HashService } from '../hash/hash.service.js';
import { UserRepository } from './user.repository.js';
import type {
  CreateUserInput,
  PublicUser,
  UserCredentials,
} from './user.types.js';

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
