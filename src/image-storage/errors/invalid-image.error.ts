import {
  DomainError,
  DomainErrorCode,
} from '../../common/errors/domain.error.js';

/** Thrown when the image service cannot read the file as an image. */
export class InvalidImageError extends DomainError {
  readonly code = DomainErrorCode.INVALID_IMAGE;

  constructor(options?: ErrorOptions) {
    super('File is not a valid image', options);
  }
}
