import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  RequestTimeoutException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Observable, TimeoutError, throwError } from 'rxjs';
import { catchError, timeout } from 'rxjs/operators';
import { ERROR_CODES } from '../constants/error-codes';

/**
 * Fails slow handlers rather than holding a mobile client's socket open until the
 * OS gives up — a phone on a weak connection should get a clear, retryable error.
 */
@Injectable()
export class TimeoutInterceptor implements NestInterceptor {
  private readonly timeoutMs: number;

  constructor(config: ConfigService) {
    this.timeoutMs = config.get<number>('app.requestTimeoutMs') ?? 20_000;
  }

  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      timeout(this.timeoutMs),
      catchError((error) =>
        throwError(() =>
          error instanceof TimeoutError
            ? new RequestTimeoutException({
                error: ERROR_CODES.SERVICE_UNAVAILABLE,
                message: 'The request took too long. Please try again.',
              })
            : error,
        ),
      ),
    );
  }
}
