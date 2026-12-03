import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { DomainError, type DomainErrorCode } from '../errors/domain.error.js';
import {
  type ErrorBody,
  ErrorCode,
  type ErrorResponse,
} from '../errors/error-response.js';

/** HTTP status for each domain error code. A missing code fails to compile. */
const statusByDomainCode = {
  EMAIL_ALREADY_EXISTS: HttpStatus.CONFLICT,
  INVALID_CREDENTIALS: HttpStatus.UNAUTHORIZED,
  USER_NOT_FOUND: HttpStatus.NOT_FOUND,
  INVALID_IMAGE: HttpStatus.BAD_REQUEST,
  IMAGE_UPLOAD_FAILED: HttpStatus.BAD_GATEWAY,
  CANNOT_FRIEND_SELF: HttpStatus.BAD_REQUEST,
  FRIEND_REQUEST_NOT_FOUND: HttpStatus.NOT_FOUND,
  FRIENDSHIP_NOT_FOUND: HttpStatus.NOT_FOUND,
  FRIEND_REQUEST_ALREADY_EXISTS: HttpStatus.CONFLICT,
  ALREADY_FRIENDS: HttpStatus.CONFLICT,
} satisfies Record<DomainErrorCode, HttpStatus>;

function toStatus(code: DomainErrorCode): HttpStatus {
  return statusByDomainCode[code];
}

const codeByStatus: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: ErrorCode.BAD_REQUEST,
  [HttpStatus.UNAUTHORIZED]: ErrorCode.UNAUTHORIZED,
  [HttpStatus.FORBIDDEN]: ErrorCode.FORBIDDEN,
  [HttpStatus.NOT_FOUND]: ErrorCode.NOT_FOUND,
  [HttpStatus.CONFLICT]: ErrorCode.CONFLICT,
  [HttpStatus.PAYLOAD_TOO_LARGE]: ErrorCode.PAYLOAD_TOO_LARGE,
};

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.adapterHost;
    const ctx = host.switchToHttp();

    const { status, body } = this.toErrorBody(exception);
    if (status >= 500) {
      const { message, stack } = toLogEntry(exception);
      this.logger.error(message, stack);
    }

    httpAdapter.reply(
      ctx.getResponse(),
      { error: body } satisfies ErrorResponse,
      status,
    );
  }

  private toErrorBody(exception: unknown): {
    status: number;
    body: ErrorBody;
  } {
    if (isJsonParseError(exception)) {
      return {
        status: HttpStatus.BAD_REQUEST,
        body: {
          code: ErrorCode.INVALID_JSON,
          message: 'Request body is not valid JSON',
        },
      };
    }

    if (exception instanceof DomainError) {
      return {
        status: toStatus(exception.code),
        body: { code: exception.code, message: exception.message },
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse();

      // Thrown with our own shape: new ConflictException({ code, message, details? })
      if (isErrorBody(response)) {
        return { status, body: response };
      }

      if (status >= 500) {
        return { status, body: internalError() };
      }

      return {
        status,
        body: {
          code: codeByStatus[status] ?? ErrorCode.BAD_REQUEST,
          message: messageOf(response, exception.message),
        },
      };
    }

    return { status: HttpStatus.INTERNAL_SERVER_ERROR, body: internalError() };
  }
}

/**
 * Errors whose message repeats the arguments they were called with, e.g.
 * PrismaClientValidationError prints the whole `data` object, including
 * passwordHash. Only their name and stack frames are logged.
 */
const ERRORS_WITH_SENSITIVE_MESSAGE = new Set(['PrismaClientValidationError']);

function toLogEntry(exception: unknown): { message: string; stack?: string } {
  if (!(exception instanceof Error)) {
    return { message: String(exception) };
  }
  if (ERRORS_WITH_SENSITIVE_MESSAGE.has(exception.name)) {
    return {
      message: `${exception.name} (message omitted: may contain sensitive data)`,
      stack: stackFramesOnly(exception.stack),
    };
  }
  return { message: exception.message, stack: exception.stack };
}

/** A stack starts with "Name: message"; keep only the "    at ..." lines. */
function stackFramesOnly(stack: string | undefined): string | undefined {
  return stack
    ?.split('\n')
    .filter((line) => line.trimStart().startsWith('at '))
    .join('\n');
}

function internalError(): ErrorBody {
  return { code: ErrorCode.INTERNAL_ERROR, message: 'Internal server error' };
}

function isErrorBody(value: unknown): value is ErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as ErrorBody).code === 'string' &&
    typeof (value as ErrorBody).message === 'string'
  );
}

function messageOf(response: string | object, fallback: string): string {
  if (typeof response === 'string') return response;
  const message = (response as { message?: unknown }).message;
  if (typeof message === 'string') return message;
  if (Array.isArray(message)) return message.join(', ');
  return fallback;
}

/** Malformed JSON body, raised by the body parser before any handler runs. */
function isJsonParseError(exception: unknown): boolean {
  if (exception instanceof HttpException) {
    return isJsonParseError(exception.cause);
  }
  return (
    typeof exception === 'object' &&
    exception !== null &&
    (exception as { type?: unknown }).type === 'entity.parse.failed'
  );
}
