import { HttpException, HttpStatus } from '@nestjs/common';
import { ERROR_CODES, ErrorCode } from '../constants/error-codes';

/**
 * Every deliberate failure in the API is an AppException, so the error filter can
 * emit a consistent `{ error, message, details }` envelope the client can act on.
 */
export class AppException extends HttpException {
  constructor(
    readonly code: ErrorCode,
    message: string,
    status: HttpStatus,
    readonly details?: Record<string, unknown>,
  ) {
    super({ error: code, message, details }, status);
  }

  static notFound(resource: string, details?: Record<string, unknown>) {
    return new AppException(
      ERROR_CODES.NOT_FOUND,
      `${resource} not found`,
      HttpStatus.NOT_FOUND,
      details,
    );
  }

  static forbidden(message = 'You do not have access to this resource') {
    return new AppException(ERROR_CODES.FORBIDDEN, message, HttpStatus.FORBIDDEN);
  }

  static conflict(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    return new AppException(code, message, HttpStatus.CONFLICT, details);
  }

  static unauthorized(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    return new AppException(code, message, HttpStatus.UNAUTHORIZED, details);
  }

  static badRequest(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    return new AppException(code, message, HttpStatus.BAD_REQUEST, details);
  }

  static planLimit(limit: number, current: number, plan: string, resource: string) {
    return new AppException(
      ERROR_CODES.PLAN_LIMIT_REACHED,
      `Your ${plan} plan allows ${limit} ${resource}. Upgrade to create more.`,
      HttpStatus.CONFLICT,
      { limit, current, plan, resource },
    );
  }

  static featureNotInPlan(feature: string, plan: string) {
    return new AppException(
      ERROR_CODES.FEATURE_NOT_IN_PLAN,
      `${feature} is not available on the ${plan} plan.`,
      HttpStatus.FORBIDDEN,
      { feature, plan },
    );
  }
}
