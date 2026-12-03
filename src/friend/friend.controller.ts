import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { DataResponse } from '../common/responses/data-response.js';
import type { PublicUser } from '../user/user.types.js';
import { FriendService } from './friend.service.js';
import type {
  FriendItem,
  FriendRequestItem,
  FriendshipStatusView,
} from './friend.types.js';

/**
 * /friends routes. Every route refers to the other user by `:userId`
 * (docs/friends/). `:userId` has no schema on purpose: a non-UUID must be a
 * 404, not the validation pipe's 400 (see FriendService).
 */
@Controller('friends')
export class FriendController {
  constructor(private readonly friendService: FriendService) {}

  /** The relationship with `:userId`. docs/friends/status.md */
  @Get('status/:userId')
  @Header('Cache-Control', 'no-store')
  async getStatus(
    @CurrentUser() user: PublicUser,
    @Param('userId') userId: string,
  ): Promise<DataResponse<FriendshipStatusView>> {
    return { data: await this.friendService.getStatus(user.id, userId) };
  }

  /** Send a friend request. docs/friends/send-request.md */
  @Post('requests/:userId')
  @Header('Cache-Control', 'no-store')
  async sendRequest(
    @CurrentUser() user: PublicUser,
    @Param('userId') userId: string,
  ): Promise<DataResponse<FriendshipStatusView>> {
    return { data: await this.friendService.sendRequest(user.id, userId) };
  }

  /** Cancel the request I sent to `:userId`. docs/friends/cancel-request.md */
  @Delete('requests/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async cancelRequest(
    @CurrentUser() user: PublicUser,
    @Param('userId') userId: string,
  ): Promise<void> {
    await this.friendService.cancelRequest(user.id, userId);
  }

  /** Accept the request `:userId` sent me. docs/friends/accept-request.md */
  @Post('requests/:userId/accept')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async acceptRequest(
    @CurrentUser() user: PublicUser,
    @Param('userId') userId: string,
  ): Promise<DataResponse<FriendshipStatusView>> {
    return { data: await this.friendService.acceptRequest(user.id, userId) };
  }

  /** Reject the request `:userId` sent me. docs/friends/reject-request.md */
  @Post('requests/:userId/reject')
  @HttpCode(HttpStatus.NO_CONTENT)
  async rejectRequest(
    @CurrentUser() user: PublicUser,
    @Param('userId') userId: string,
  ): Promise<void> {
    await this.friendService.rejectRequest(user.id, userId);
  }

  /** Pending requests sent to me. docs/friends/incoming-requests.md */
  @Get('requests/incoming')
  @Header('Cache-Control', 'no-store')
  async listIncoming(
    @CurrentUser() user: PublicUser,
  ): Promise<DataResponse<FriendRequestItem[]>> {
    return { data: await this.friendService.listIncoming(user.id) };
  }

  /** Pending requests I sent. docs/friends/outgoing-requests.md */
  @Get('requests/outgoing')
  @Header('Cache-Control', 'no-store')
  async listOutgoing(
    @CurrentUser() user: PublicUser,
  ): Promise<DataResponse<FriendRequestItem[]>> {
    return { data: await this.friendService.listOutgoing(user.id) };
  }

  /** Friends of `:userId` (anyone). docs/friends/list-friends.md */
  @Get('of/:userId')
  @Header('Cache-Control', 'no-store')
  async listFriends(
    @Param('userId') userId: string,
  ): Promise<DataResponse<FriendItem[]>> {
    return { data: await this.friendService.listFriends(userId) };
  }

  /**
   * Unfriend `:userId`. docs/friends/unfriend.md
   * One segment only, so it never matches `requests/:userId`.
   */
  @Delete(':userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async unfriend(
    @CurrentUser() user: PublicUser,
    @Param('userId') userId: string,
  ): Promise<void> {
    await this.friendService.unfriend(user.id, userId);
  }
}
