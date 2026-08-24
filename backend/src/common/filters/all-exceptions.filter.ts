import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import { ERROR_CODES } from '../constants/error-codes';

type ErrorBody = {
  statusCode: number;
  error: string;
  message: string;
  details?: unknown;
  requestId: string;
  timestamp: string;
};

/**
 * Single exit point for every error. Guarantees the documented envelope
 * (docs/04-api-contracts.md) and guarantees no internal detail — stack traces,
 * SQL, constraint names — ever reaches a client.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const requestId = (request.headers['x-request-id'] as string) ?? 'unknown';

    const body = this.toErrorBody(exception, requestId);

    if (body.statusCode >= 500) {
      this.logger.error(
        `${request.method} ${request.url} → ${body.statusCode} ${body.error}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else if (body.statusCode === 401 || body.statusCode === 403) {
      this.logger.warn(`${request.method} ${request.url} → ${body.statusCode} ${body.error}`);
    }

    response.status(body.statusCode).json(body);
  }

  private toErrorBody(exception: unknown, requestId: string): ErrorBody {
    const timestamp = new Date().toISOString();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();

      if (typeof payload === 'object' && payload !== null) {
        const record = payload as Record<string, unknown>;
        return {
          statusCode: status,
          error: (record.error as string) ?? this.defaultCodeForStatus(status),
          message: this.normalizeMessage(record.message) ?? exception.message,
          details: record.details,
          requestId,
          timestamp,
        };
      }

      return {
        statusCode: status,
        error: this.defaultCodeForStatus(status),
        message: String(payload),
        requestId,
        timestamp,
      };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return { ...this.fromPrisma(exception), requestId, timestamp };
    }

    if (exception instanceof Prisma.PrismaClientValidationError) {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        error: ERROR_CODES.VALIDATION_FAILED,
        message: 'The request could not be processed.',
        requestId,
        timestamp,
      };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: ERROR_CODES.INTERNAL_ERROR,
      message: 'Something went wrong. Please try again.',
      requestId,
      timestamp,
    };
  }

  /** Maps Prisma failures to client-safe messages without leaking column names. */
  private fromPrisma(error: Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case 'P2002':
        return {
          statusCode: HttpStatus.CONFLICT,
          error: ERROR_CODES.CONFLICT,
          message: 'That value is already in use.',
        };
      case 'P2025':
        return {
          statusCode: HttpStatus.NOT_FOUND,
          error: ERROR_CODES.NOT_FOUND,
          message: 'The requested resource does not exist.',
        };
      case 'P2003':
        return {
          statusCode: HttpStatus.CONFLICT,
          error: ERROR_CODES.CONFLICT,
          message: 'This item is referenced by something else and cannot be changed.',
        };
      case 'P2034':
        return {
          statusCode: HttpStatus.CONFLICT,
          error: ERROR_CODES.CONFLICT,
          message: 'The request conflicted with another change. Please retry.',
        };
      default:
        this.logger.error(`Unhandled Prisma error ${error.code}: ${error.message}`);
        return {
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          error: ERROR_CODES.INTERNAL_ERROR,
          message: 'Something went wrong. Please try again.',
        };
    }
  }

  private normalizeMessage(message: unknown): string | undefined {
    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.join('; ');
    return undefined;
  }

  private defaultCodeForStatus(status: number): string {
    switch (status) {
      case 400:
        return ERROR_CODES.VALIDATION_FAILED;
      case 401:
        return ERROR_CODES.TOKEN_INVALID;
      case 403:
        return ERROR_CODES.FORBIDDEN;
      case 404:
        return ERROR_CODES.NOT_FOUND;
      case 409:
        return ERROR_CODES.CONFLICT;
      case 429:
        return ERROR_CODES.RATE_LIMITED;
      case 503:
        return ERROR_CODES.SERVICE_UNAVAILABLE;
      default:
        return ERROR_CODES.INTERNAL_ERROR;
    }
  }
}
