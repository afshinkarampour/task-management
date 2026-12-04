import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  Logger,
} from '@nestjs/common';
import { tap } from 'rxjs';
import type { Request, Response } from 'express';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    const startTime = Date.now();

    return next.handle().pipe(
      // map((response) => {
      //   return {
      //     data: response,
      //   };
      // }),

      tap(() => {
        const duration = Date.now() - startTime;

        this.logger.log(`${request.method} ${request.url}`);
        this.logger.log(response.statusCode);
        this.logger.log(`Request took ${duration}ms`);
      }),
    );
  }
}
