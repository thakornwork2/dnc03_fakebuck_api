import {
  DomainError,
  DomainErrorCode,
} from '../../common/errors/domain.error.js';

/**
 * Thrown when the image service is down, times out or refuses our request.
 * The message is safe to show; the cause stays on the server.
 */
export class ImageUploadFailedError extends DomainError {
  readonly code = DomainErrorCode.IMAGE_UPLOAD_FAILED;

  constructor(options?: ErrorOptions) {
    super('Could not upload the image. Please try again.', options);
  }
}
