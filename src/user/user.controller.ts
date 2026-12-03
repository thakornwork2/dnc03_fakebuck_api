import { Controller, Get, Header, Param } from '@nestjs/common';
import type { DataResponse } from '../common/responses/data-response.js';
import { UserService } from './user.service.js';
import type { UserProfile } from './user.types.js';

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  /**
   * Another user's public profile. Protected by the global AuthGuard.
   * `id` has no schema on purpose: a non-UUID id must be a 404, not the
   * pipe's 400 (see UserService.getProfileById).
   */
  @Get(':id')
  // Needs a token: never cache it in shared caches.
  @Header('Cache-Control', 'no-store')
  async getProfile(
    @Param('id') id: string,
  ): Promise<DataResponse<UserProfile>> {
    const profile = await this.userService.getProfileById(id);
    return { data: profile };
  }
}
