import {
  ArgumentsHost,
  ConflictException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaExceptionFilter } from './prisma-exception.filter';

describe('PrismaExceptionFilter', () => {
  let filter: PrismaExceptionFilter;
  let response: {
    status: jest.Mock;
    json: jest.Mock;
  };
  let host: ArgumentsHost;

  beforeEach(() => {
    filter = new PrismaExceptionFilter();

    response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };

    host = {
      switchToHttp: () => ({
        getResponse: () => response,
      }),
    } as unknown as ArgumentsHost;
  });

  it('should return 404 for P2025', () => {
    const exception = new Prisma.PrismaClientKnownRequestError(
      'Record not found',
      {
        code: 'P2025',
        clientVersion: '7.9.1',
      },
    );

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(404);
    expect(response.json).toHaveBeenCalledWith(
      new NotFoundException('Resource not found').getResponse(),
    );
  });

  it('should return 409 for P2002', () => {
    const exception = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      {
        code: 'P2002',
        clientVersion: '7.9.1',
      },
    );

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(409);
    expect(response.json).toHaveBeenCalledWith(
      new ConflictException('Resource already exists').getResponse(),
    );
  });

  it('should log unknown Prisma errors and return 500', () => {
    const loggerSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {});

    const exception = new Prisma.PrismaClientKnownRequestError(
      'Internal database details',
      {
        code: 'P1001',
        clientVersion: '7.9.1',
      },
    );

    try {
      filter.catch(exception, host);

      expect(loggerSpy).toHaveBeenCalledWith(
        'Unhandled Prisma error code: P1001',
        exception.stack,
      );
      expect(response.status).toHaveBeenCalledWith(500);
      expect(response.json).toHaveBeenCalledWith(
        new InternalServerErrorException('Internal server error').getResponse(),
      );
    } finally {
      loggerSpy.mockRestore();
    }
  });
});
