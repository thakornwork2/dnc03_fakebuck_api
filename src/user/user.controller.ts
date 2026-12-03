import {
  type CallHandler,
  Controller,
  type ExecutionContext,
  FileTypeValidator,
  Get,
  Header,
  Param,
  ParseFilePipe,
  PayloadTooLargeException,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { ValidationException } from '../common/errors/validation.exception.js';
import type { DataResponse } from '../common/responses/data-response.js';
import { UserService } from './user.service.js';
import type { PublicUser, UserImageKind, UserProfile } from './user.types.js';

/** Largest image accepted, in bytes (5 MB). */
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const FILE_REQUIRED = 'File is required';
const FILE_TYPE_NOT_ALLOWED = 'File must be a JPEG, PNG or WebP image';

/**
 * Reads multipart field `file` into memory (never on disk), one file at most,
 * and stops reading past the size limit. Multer's limit error (413) gets a
 * message with the limit; the filter gives it the code PAYLOAD_TOO_LARGE.
 */
class ImageFileInterceptor extends FileInterceptor('file', {
  limits: { fileSize: MAX_IMAGE_SIZE, files: 1 },
}) {
  override async intercept(context: ExecutionContext, next: CallHandler) {
    try {
      return await super.intercept(context, next);
    } catch (error) {
      if (error instanceof PayloadTooLargeException) {
        throw new PayloadTooLargeException('File must be at most 5 MB', {
          cause: error,
        });
      }
      throw error;
    }
  }
}

/**
 * Requires the file and checks its type from its content (magic numbers, via
 * the `file-type` package that comes with @nestjs/common), not from its name
 * or the client's Content-Type. Errors use the usual VALIDATION_ERROR shape.
 */
const imageFilePipe = new ParseFilePipe({
  validators: [
    new FileTypeValidator({
      fileType: /^image\/(jpeg|png|webp)$/,
      errorMessage: FILE_TYPE_NOT_ALLOWED,
    }),
  ],
  exceptionFactory: (message) =>
    new ValidationException([
      message === FILE_REQUIRED
        ? { field: 'file', code: 'invalid_type', message: FILE_REQUIRED }
        : {
            field: 'file',
            code: 'invalid_value',
            message: FILE_TYPE_NOT_ALLOWED,
          },
    ]),
});

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  // `me/...` routes come before `:id`, so "me" is never read as an id.

  /**
   * Replace the signed-in user's profile picture.
   * See docs/users/update-images.md.
   */
  @Put('me/profile-image')
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(ImageFileInterceptor)
  uploadProfileImage(
    @CurrentUser() user: PublicUser,
    @UploadedFile(imageFilePipe) file: Express.Multer.File,
  ): Promise<DataResponse<PublicUser>> {
    return this.updateImage(user, 'profile', file);
  }

  /** Replace the signed-in user's cover picture. Same as the profile picture. */
  @Put('me/cover-image')
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(ImageFileInterceptor)
  uploadCoverImage(
    @CurrentUser() user: PublicUser,
    @UploadedFile(imageFilePipe) file: Express.Multer.File,
  ): Promise<DataResponse<PublicUser>> {
    return this.updateImage(user, 'cover', file);
  }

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

  private async updateImage(
    user: PublicUser,
    kind: UserImageKind,
    file: Express.Multer.File,
  ): Promise<DataResponse<PublicUser>> {
    const updated = await this.userService.updateImage(
      user.id,
      kind,
      file.buffer,
    );
    return { data: updated };
  }
}
