import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';

/** Password hashing with argon2id (the argon2 package defaults). */
@Injectable()
export class HashService {
  hash(plain: string): Promise<string> {
    return argon2.hash(plain, { type: argon2.argon2id });
  }

  /** Returns false for a wrong password or a value that is not an argon2 hash. */
  async verify(hash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch {
      return false;
    }
  }
}
