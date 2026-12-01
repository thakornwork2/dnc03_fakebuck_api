import { Injectable } from '@nestjs/common';
import { HashService } from '../hash/hash.service.js';
import { type PublicUser, UserRepository } from './user.repository.js';

export type { PublicUser } from './user.repository.js';

export interface CreateUserInput {
  email: string;
  /** Plain password; hashed before saving. */
  password: string;
  displayName?: string;
}

@Injectable()
export class UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly hashService: HashService,
  ) {}

  existsByEmail(email: string): Promise<boolean> {
    return this.userRepository.existsByEmail(email);
  }

  async create(input: CreateUserInput): Promise<PublicUser> {
    return this.userRepository.create({
      email: input.email,
      passwordHash: await this.hashService.hash(input.password),
      displayName: input.displayName,
    });
  }
}
