/**
 * Business-rule errors. They carry a stable code but know nothing about HTTP;
 * AllExceptionsFilter maps each code to a status.
 */
export const DomainErrorCode = {
  EMAIL_ALREADY_EXISTS: 'EMAIL_ALREADY_EXISTS',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  USER_NOT_FOUND: 'USER_NOT_FOUND',
  INVALID_IMAGE: 'INVALID_IMAGE',
  IMAGE_UPLOAD_FAILED: 'IMAGE_UPLOAD_FAILED',
  CANNOT_FRIEND_SELF: 'CANNOT_FRIEND_SELF',
  FRIEND_REQUEST_NOT_FOUND: 'FRIEND_REQUEST_NOT_FOUND',
  FRIENDSHIP_NOT_FOUND: 'FRIENDSHIP_NOT_FOUND',
  FRIEND_REQUEST_ALREADY_EXISTS: 'FRIEND_REQUEST_ALREADY_EXISTS',
  ALREADY_FRIENDS: 'ALREADY_FRIENDS',
} as const;

export type DomainErrorCode =
  (typeof DomainErrorCode)[keyof typeof DomainErrorCode];

export abstract class DomainError extends Error {
  abstract readonly code: DomainErrorCode;

  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}
