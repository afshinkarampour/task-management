import {
  ArgumentsHost,
  Catch,
  ConflictException,
  ExceptionFilter,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from 'generated/prisma/client';

import type { Response } from 'express';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter<Prisma.PrismaClientKnownRequestError> {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();

    switch (exception.code) {
      case 'P2025': {
        const error = new NotFoundException('Resource not found');

        return response.status(error.getStatus()).json(error.getResponse());
      }

      case 'P2002': {
        const error = new ConflictException('Resource already exists');

        return response.status(error.getStatus()).json(error.getResponse());
      }

      default: {
        this.logger.error(
          `Unhandled Prisma error code: ${exception.code}`,
          exception.stack,
        );

        const error = new InternalServerErrorException('Internal server error');

        return response.status(error.getStatus()).json(error.getResponse());
      }
    }
  }
}
