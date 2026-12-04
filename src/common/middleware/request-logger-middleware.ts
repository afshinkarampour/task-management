import { Injectable, NestMiddleware } from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';

interface RequestWithId extends Request {
  requestId: string;
}

@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  use(req: RequestWithId, res: Response, next: NextFunction): void {
    req.requestId = '123456789';
    console.log(`Incoming request: ${req.method} ${req.url} ${req.requestId}`);
    next();
  }
}
