import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { HashService } from '../hash/hash.service.js';
import { ImageStorageService } from '../image-storage/image-storage.service.js';
import type { ImageTransformation } from '../image-storage/image-storage.types.js';
import { UserNotFoundError } from './errors/user-not-found.error.js';
import { UserRepository } from './user.repository.js';
import type {
  CreateUserInput,
  PublicUser,
  UserCredentials,
  UserImageKind,
  UserProfile,
} from './user.types.js';

const uuidSchema = z.uuid();

/**
 * Cloudinary settings per picture kind. The public_id is fixed per user, so a
 * new upload replaces the old picture.
 */
const IMAGE_SETTINGS: Record<
  UserImageKind,
  { publicIdName: string; transformation: ImageTransformation[] }
> = {
  // 400×400, cropped around the face.
  profile: {
    publicIdName: 'profile',
    transformation: [
      { width: 400, height: 400, crop: 'fill', gravity: 'face' },
    ],
  },
  // 1640×624 (about Facebook's cover ratio), Cloudinary picks the focus.
  cover: {
    publicIdName: 'cover',
    transformation: [
      { width: 1640, height: 624, crop: 'fill', gravity: 'auto' },
    ],
  },
};

@Injectable()
export class UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly hashService: HashService,
    private readonly imageStorage: ImageStorageService,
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

  /**
   * Uploads a new profile or cover picture for `userId`, replacing the old one
   * on Cloudinary (fixed public_id per user and kind), then saves its URL.
   * If saving fails, the new picture is already on Cloudinary but the DB
   * keeps the old URL (old version); the next upload fixes it.
   * @returns the updated user.
   */
  async updateImage(
    userId: string,
    kind: UserImageKind,
    image: Buffer,
  ): Promise<PublicUser> {
    const { publicIdName, transformation } = IMAGE_SETTINGS[kind];
    const { secureUrl } = await this.imageStorage.upload(image, {
      publicId: `fakebuck/users/${userId}/${publicIdName}`,
      transformation,
    });
    return this.userRepository.updateImageUrl(userId, kind, secureUrl);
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
