import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import * as bcrypt from 'bcrypt';

import { AppModule } from './../src/app.module';
import { PrismaExceptionFilter } from './../src/common/filters/prisma-exception.filter';
import { ResponseInterceptor } from './../src/common/interceptors/response.interceptor';
import { JwtService } from '@nestjs/jwt';
import { Role } from 'generated/prisma/enums';
import { CreateTaskDto } from 'src/dto/create-task.dto';
import { PrismaService } from '../src/prisma/prisma.service';
import { randomUUID } from 'node:crypto';
import { UpdateTaskDto } from 'src/dto/update-task.dto';
import { LoginDto } from 'src/dto/login.dto';

interface ApiResponse<T> {
  data: T;
}

interface TaskRecordResponse {
  id: number;
  title: string;
  completed: boolean;
  description: string | null;
  createdAt: string;
  userId: number;
}

interface TaskListItemResponse {
  id: number;
  title: string;
  completed: boolean;
  description: string | null;
  createdAt: string;
  user: {
    id: number;
    name: string;
    email: string;
    role: string;
  };
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

interface TaskListResponse {
  data: TaskListItemResponse[];
  meta: PaginationMeta;
}

interface LoginResponse {
  access_token: string;
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((item: unknown) => typeof item === 'string')
  );
}

function getResponseBody<T>(body: unknown): T {
  if (typeof body !== 'object' || body === null) {
    throw new Error('Invalid API response body');
  }

  return body as T;
}

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;
  let prisma: PrismaService;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    // Middleware
    app.use(helmet());
    app.use(cookieParser());

    // Global Validation Pipe
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    // Global Exception Filter
    app.useGlobalFilters(new PrismaExceptionFilter());

    // Global Response Interceptor
    app.useGlobalInterceptors(new ResponseInterceptor());

    await app.init();

    jwtService = app.get(JwtService);

    prisma = app.get(PrismaService);
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer()).get('/').expect(200).expect({
      data: 'Hello World!',
    });
  });

  it('/tasks (GET) - should reject unauthenticated requests', () => {
    return request(app.getHttpServer()).get('/tasks').expect(401);
  });

  it('/tasks (GET) - should reject USER role', () => {
    const accessToken = jwtService.sign({
      sub: 1,
      email: 'user@test.com',
      role: Role.USER,
    });

    return request(app.getHttpServer())
      .get('/tasks')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);
  });

  it('/tasks (GET) - should return tasks for ADMIN role', async () => {
    const accessToken = jwtService.sign({
      sub: 1,
      email: 'admin@test.com',
      role: Role.ADMIN,
    });

    const response = await request(app.getHttpServer())
      .get('/tasks')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    const responseBody = getResponseBody<ApiResponse<TaskListResponse>>(
      response.body,
    );

    expect(Array.isArray(responseBody.data.data)).toBe(true);
    expect(responseBody.data).toHaveProperty('meta');
    expect(responseBody.data.meta).toHaveProperty('page');
    expect(responseBody.data.meta).toHaveProperty('limit');
    expect(responseBody.data.meta).toHaveProperty('total');
    expect(responseBody.data.meta).toHaveProperty('totalPages');
    expect(responseBody.data.meta).toHaveProperty('hasNextPage');
    expect(responseBody.data.meta).toHaveProperty('hasPreviousPage');
    expect(typeof responseBody.data.meta.page).toBe('number');
    expect(typeof responseBody.data.meta.limit).toBe('number');
    expect(typeof responseBody.data.meta.total).toBe('number');
    expect(typeof responseBody.data.meta.totalPages).toBe('number');
    expect(typeof responseBody.data.meta.hasNextPage).toBe('boolean');
    expect(typeof responseBody.data.meta.hasPreviousPage).toBe('boolean');
  });

  it('/tasks (POST) - should create a task', async () => {
    let userId: number | undefined;
    try {
      const user = await prisma.user.create({
        data: {
          name: 'admin',
          email: `admin${randomUUID()}@test.com`,
          password: '123456',
          role: Role.ADMIN,
        },
      });

      userId = user.id;

      const accessToken = jwtService.sign({
        sub: user.id,
        email: user.email,
        role: Role.ADMIN,
      });

      const createTaskDto: CreateTaskDto = {
        title: 'test title',
        description: 'description test',
        userId: user.id,
      };

      const response = await request(app.getHttpServer())
        .post('/tasks')
        .send(createTaskDto)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(201);

      const responseBody = getResponseBody<ApiResponse<TaskRecordResponse>>(
        response.body,
      );

      expect(responseBody.data.title).toBe('test title');
      expect(responseBody.data.description).toBe('description test');
      expect(responseBody.data.completed).toBe(false);
      expect(responseBody.data.userId).toBe(user.id);

      const task = await prisma.task.findUnique({
        where: { id: responseBody.data.id },
      });

      expect(task).not.toBeNull();
      expect(task?.title).toBe('test title');
      expect(task?.userId).toBe(userId);
    } finally {
      try {
        if (userId !== undefined) {
          await prisma.task.deleteMany({
            where: { userId },
          });
        }
      } finally {
        if (userId !== undefined) {
          await prisma.user.deleteMany({
            where: { id: userId },
          });
        }
      }
    }
  });

  it('/tasks (POST) - should currectly validate title property', async () => {
    let userId: number | undefined;
    try {
      const user = await prisma.user.create({
        data: {
          name: 'admin',
          email: `admin${randomUUID()}@test.com`,
          password: '123456',
          role: Role.ADMIN,
        },
      });

      userId = user.id;
      const accessToken = jwtService.sign({
        sub: user.id,
        email: user.email,
        role: Role.ADMIN,
      });

      const createTaskDto: CreateTaskDto = {
        title: '',
        description: 'description test',
        userId: user.id,
      };

      await request(app.getHttpServer())
        .post('/tasks')
        .send(createTaskDto)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    } finally {
      try {
        if (userId !== undefined) {
          await prisma.task.deleteMany({
            where: { userId },
          });
        }
      } finally {
        if (userId !== undefined) {
          await prisma.user.deleteMany({
            where: { id: userId },
          });
        }
      }
    }
  });

  it('/tasks (POST) - should reject non-string title', async () => {
    let userId: number | undefined;
    try {
      const user = await prisma.user.create({
        data: {
          name: 'admin',
          email: `admin${randomUUID()}@test.com`,
          password: '123456',
          role: Role.ADMIN,
        },
      });

      userId = user.id;
      const accessToken = jwtService.sign({
        sub: user.id,
        email: user.email,
        role: Role.ADMIN,
      });

      const createTaskDto = {
        title: 4545,
        description: 'description test',
        userId: user.id,
      };

      await request(app.getHttpServer())
        .post('/tasks')
        .send(createTaskDto)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);

      const taskCount = await prisma.task.count({ where: { userId } });
      expect(taskCount).toBe(0);
    } finally {
      try {
        if (userId !== undefined) {
          await prisma.task.deleteMany({
            where: { userId },
          });
        }
      } finally {
        if (userId !== undefined) {
          await prisma.user.deleteMany({
            where: { id: userId },
          });
        }
      }
    }
  });

  it('/tasks/:id (PATCH) - should update a task', async () => {
    let userId: number | undefined;
    try {
      const user = await prisma.user.create({
        data: {
          name: 'admin',
          email: `admin${randomUUID()}@test.com`,
          password: '123456',
          role: Role.ADMIN,
        },
      });

      userId = user.id;
      const accessToken = jwtService.sign({
        sub: user.id,
        email: user.email,
        role: Role.ADMIN,
      });

      const task = await prisma.task.create({
        data: {
          title: 'old title',
          description: 'description test',
          userId: user.id,
        },
      });

      const updateTaskDto: UpdateTaskDto = {
        title: 'new title',
      };

      const response = await request(app.getHttpServer())
        .patch(`/tasks/${task.id}`)
        .send(updateTaskDto)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const responseBody = getResponseBody<ApiResponse<TaskRecordResponse>>(
        response.body,
      );

      expect(responseBody.data.title).toBe('new title');
      const updatedTask = await prisma.task.findUnique({
        where: { id: responseBody.data.id },
      });
      expect(updatedTask).toHaveProperty('title');
      expect(updatedTask?.title).toBe('new title');
      expect(updatedTask?.userId).toBe(user.id);
    } finally {
      try {
        if (userId !== undefined) {
          await prisma.task.deleteMany({
            where: { userId },
          });
        }
      } finally {
        if (userId !== undefined) {
          await prisma.user.deleteMany({
            where: { id: userId },
          });
        }
      }
    }
  });

  it('/tasks/:id (PATCH) - should return 404 for non-existing task', async () => {
    let userId: number | undefined;
    try {
      const user = await prisma.user.create({
        data: {
          name: 'admin',
          email: `admin${randomUUID()}@test.com`,
          password: '123456',
          role: Role.ADMIN,
        },
      });

      userId = user.id;
      const accessToken = jwtService.sign({
        sub: user.id,
        email: user.email,
        role: Role.ADMIN,
      });

      const updateTaskDto: UpdateTaskDto = {
        title: 'new title',
      };

      await request(app.getHttpServer())
        .patch(`/tasks/1234`)
        .send(updateTaskDto)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(404);
    } finally {
      if (userId !== undefined) {
        await prisma.user.deleteMany({
          where: { id: userId },
        });
      }
    }
  });

  it('/tasks/:id (DELETE) - should delete a task', async () => {
    let userId: number | undefined;
    try {
      const user = await prisma.user.create({
        data: {
          name: 'admin',
          email: `admin${randomUUID()}@test.com`,
          password: '123456',
          role: Role.ADMIN,
        },
      });

      userId = user.id;
      const accessToken = jwtService.sign({
        sub: user.id,
        email: user.email,
        role: Role.ADMIN,
      });

      const task = await prisma.task.create({
        data: {
          title: 'old title',
          description: 'description test',
          userId: user.id,
        },
      });

      await request(app.getHttpServer())
        .delete(`/tasks/${task.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const deletedTask = await prisma.task.findUnique({
        where: { id: task.id },
      });
      expect(deletedTask).toBeNull();
    } finally {
      try {
        if (userId !== undefined) {
          await prisma.task.deleteMany({
            where: { userId },
          });
        }
      } finally {
        if (userId !== undefined) {
          await prisma.user.deleteMany({
            where: { id: userId },
          });
        }
      }
    }
  });

  it('/tasks/:id (DELETE) - should return 404 for non-existing task', async () => {
    let userId: number | undefined;
    try {
      const user = await prisma.user.create({
        data: {
          name: 'admin',
          email: `admin${randomUUID()}@test.com`,
          password: '123456',
          role: Role.ADMIN,
        },
      });

      userId = user.id;
      const accessToken = jwtService.sign({
        sub: user.id,
        email: user.email,
        role: Role.ADMIN,
      });

      await request(app.getHttpServer())
        .delete(`/tasks/1234`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(404);
    } finally {
      if (userId !== undefined) {
        await prisma.user.deleteMany({
          where: { id: userId },
        });
      }
    }
  });

  it('/tasks (GET) - should return paginated tasks', async () => {
    let userId: number | undefined;
    try {
      const user = await prisma.user.create({
        data: {
          name: 'admin',
          email: `admin${randomUUID()}@test.com`,
          password: '123456',
          role: Role.ADMIN,
        },
      });

      userId = user.id;
      const accessToken = jwtService.sign({
        sub: user.id,
        email: user.email,
        role: Role.ADMIN,
      });

      await prisma.task.create({
        data: {
          title: 'title1',
          description: 'description test1',
          userId: user.id,
        },
      });
      await prisma.task.create({
        data: {
          title: 'title2',
          description: 'description test2',
          userId: user.id,
        },
      });
      await prisma.task.create({
        data: {
          title: 'title3',
          description: 'description test3',
          userId: user.id,
        },
      });

      const response = await request(app.getHttpServer())
        .get(`/tasks?page=1&limit=2&userId=${user.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const responseBody = getResponseBody<ApiResponse<TaskListResponse>>(
        response.body,
      );

      expect(responseBody.data.data).toHaveLength(2);
      expect(responseBody.data.meta.page).toBe(1);
      expect(responseBody.data.meta.limit).toBe(2);
      expect(responseBody.data.meta.total).toBe(3);
      expect(responseBody.data.meta.totalPages).toBe(2);
      expect(responseBody.data.meta.hasNextPage).toBe(true);
      expect(responseBody.data.meta.hasPreviousPage).toBe(false);
    } finally {
      try {
        if (userId !== undefined) {
          await prisma.task.deleteMany({
            where: { userId },
          });
        }
      } finally {
        if (userId !== undefined) {
          await prisma.user.deleteMany({
            where: { id: userId },
          });
        }
      }
    }
  });

  it('/tasks (GET) - should return filterd tasks', async () => {
    let userId: number | undefined;
    try {
      const user = await prisma.user.create({
        data: {
          name: 'admin',
          email: `admin${randomUUID()}@test.com`,
          password: '123456',
          role: Role.ADMIN,
        },
      });

      userId = user.id;
      const accessToken = jwtService.sign({
        sub: user.id,
        email: user.email,
        role: Role.ADMIN,
      });

      await prisma.task.create({
        data: {
          title: 'Node.js Backend',
          description: 'description test1',
          userId: user.id,
        },
      });
      await prisma.task.create({
        data: {
          title: 'NestJS Backend',
          description: 'description test2',
          userId: user.id,
        },
      });
      await prisma.task.create({
        data: {
          title: 'React Frontend',
          description: 'description test3',
          userId: user.id,
        },
      });

      const response = await request(app.getHttpServer())
        .get(`/tasks?search=Backend&userId=${user.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const responseBody = getResponseBody<ApiResponse<TaskListResponse>>(
        response.body,
      );

      expect(responseBody.data.data).toHaveLength(2);

      expect(responseBody.data.data.map((task) => task.title).sort()).toEqual([
        'NestJS Backend',
        'Node.js Backend',
      ]);
    } finally {
      try {
        if (userId !== undefined) {
          await prisma.task.deleteMany({
            where: { userId },
          });
        }
      } finally {
        if (userId !== undefined) {
          await prisma.user.deleteMany({
            where: { id: userId },
          });
        }
      }
    }
  });

  describe('AuthController (e2e)', () => {
    it('/login (POST) - should login user seccessfuly', async () => {
      let userId: number | undefined;
      try {
        const hashedPassword = await bcrypt.hash('123456', 10);
        const user = await prisma.user.create({
          data: {
            name: 'admin',
            email: `user${randomUUID()}@test.com`,
            password: hashedPassword,
            role: Role.ADMIN,
          },
        });

        userId = user.id;

        const loginDto: LoginDto = {
          email: user.email,
          password: '123456',
        };

        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send(loginDto)
          .expect(201);

        const responseBody = getResponseBody<ApiResponse<LoginResponse>>(
          response.body,
        );

        expect(responseBody.data.access_token).toBeDefined();
        expect(typeof responseBody.data.access_token).toBe('string');

        const cookies = response.headers['set-cookie'];

        expect(cookies).toBeDefined();
        expect(Array.isArray(cookies)).toBe(true);

        const cookieString = Array.isArray(cookies) ? cookies.join(';') : '';

        expect(cookieString).toContain('refresh_token=');
        expect(cookieString).toContain('HttpOnly');
        expect(cookieString).toContain('SameSite=Strict');
        expect(cookieString).toContain('Path=/auth');

        const session = await prisma.refreshSession.findFirst({
          where: { userId },
        });

        expect(session).not.toBeNull();
        expect(session?.tokenHash).toBeDefined();
      } finally {
        try {
          await prisma.refreshSession.deleteMany({
            where: { userId },
          });
        } finally {
          if (userId !== undefined) {
            await prisma.user.deleteMany({
              where: { id: userId },
            });
          }
        }
      }
    });

    it('/login (POST) - should return Unauthorized', async () => {
      let userId: number | undefined;
      try {
        const hashedPassword = await bcrypt.hash('123456', 10);
        const user = await prisma.user.create({
          data: {
            name: 'admin',
            email: `user${randomUUID()}@test.com`,
            password: hashedPassword,
            role: Role.ADMIN,
          },
        });

        userId = user.id;

        const loginDto: LoginDto = {
          email: user.email,
          password: '123457',
        };

        await request(app.getHttpServer())
          .post('/auth/login')
          .send(loginDto)
          .expect(401);

        const session = await prisma.refreshSession.findFirst({
          where: { userId },
        });

        expect(session).toBeNull();
      } finally {
        try {
          await prisma.refreshSession.deleteMany({
            where: { userId },
          });
        } finally {
          if (userId !== undefined) {
            await prisma.user.deleteMany({
              where: { id: userId },
            });
          }
        }
      }
    });

    it('/login (POST) - should take refresh token seccessfuly', async () => {
      let userId: number | undefined;

      try {
        const hashedPassword = await bcrypt.hash('123456', 10);
        const user = await prisma.user.create({
          data: {
            name: 'A user',
            email: `user${randomUUID()}@test.com`,
            password: hashedPassword,
            role: Role.USER,
          },
        });

        userId = user.id;

        const loginDto: LoginDto = {
          email: user.email,
          password: '123456',
        };

        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send(loginDto)
          .expect(201);

        const cookies: unknown = response.headers['set-cookie'];

        if (!isStringArray(cookies)) {
          throw new Error('Invalid Set-Cookie header');
        }

        const refreshCookie = cookies.find((cookie) =>
          cookie.startsWith('refresh_token='),
        );

        if (!refreshCookie) {
          throw new Error('Refresh token cookie was not returned');
        }

        const refreshResponse = await request(app.getHttpServer())
          .post('/auth/refresh')
          .set('Cookie', refreshCookie)
          .expect(201);

        const responseBody = getResponseBody<ApiResponse<LoginResponse>>(
          refreshResponse.body,
        );

        expect(responseBody.data.access_token).toBeDefined();
        expect(typeof responseBody.data.access_token).toBe('string');

        const newCookies: unknown = refreshResponse.headers['set-cookie'];

        if (!isStringArray(newCookies)) {
          throw new Error('Invalid Set-Cookie header');
        }

        const newRefreshCookie = newCookies.find((cookie) =>
          cookie.startsWith('refresh_token='),
        );

        if (!newRefreshCookie) {
          throw new Error('New refresh token cookie was not returned');
        }

        // Compare two Refresh Tokens
        const oldToken = refreshCookie.match(/^refresh_token=([^;]+)/)?.[1];
        const newToken = newRefreshCookie.match(/^refresh_token=([^;]+)/)?.[1];

        if (!oldToken || !newToken) {
          throw new Error('Invalid refresh token cookie format');
        }

        expect(oldToken).not.toEqual(newToken);
      } finally {
        try {
          if (userId !== undefined) {
            await prisma.refreshSession.deleteMany({
              where: { userId },
            });
          }
        } finally {
          if (userId !== undefined) {
            await prisma.user.deleteMany({
              where: { id: userId },
            });
          }
        }
      }
    });

    it('/login (POST) - should return 401 when use old refresh token', async () => {
      let userId: number | undefined;
      try {
        const hashedPassword = await bcrypt.hash('123456', 10);
        const user = await prisma.user.create({
          data: {
            name: 'A user',
            email: `user${randomUUID()}@test.com`,
            password: hashedPassword,
            role: Role.USER,
          },
        });

        userId = user.id;

        const loginDto: LoginDto = {
          email: user.email,
          password: '123456',
        };

        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send(loginDto)
          .expect(201);

        const cookies: unknown = response.headers['set-cookie'];

        if (!isStringArray(cookies)) {
          throw new Error('Invalid Set-Cookie header');
        }

        const oldRefreshCookie = cookies.find((cookie) =>
          cookie.startsWith('refresh_token='),
        );

        if (!oldRefreshCookie) {
          throw new Error('Refresh token cookie was not returned');
        }

        const refreshResponse = await request(app.getHttpServer())
          .post('/auth/refresh')
          .set('Cookie', oldRefreshCookie)
          .expect(201);

        const newCookies: unknown = refreshResponse.headers['set-cookie'];

        if (!isStringArray(newCookies)) {
          throw new Error('Invalid Set-Cookie header');
        }

        const newRefreshCookie = newCookies.find((cookie) =>
          cookie.startsWith('refresh_token='),
        );

        if (!newRefreshCookie) {
          throw new Error('New refresh token cookie was not returned');
        }

        //refresh request with old refresh token
        await request(app.getHttpServer())
          .post('/auth/refresh')
          .set('Cookie', oldRefreshCookie)
          .expect(401);

        const session = await prisma.refreshSession.findFirst({
          where: { userId },
        });

        expect(session).not.toBeNull();
        expect(session?.tokenHash).toBeDefined();
        expect(session?.revokedAt).not.toBeNull();
      } finally {
        try {
          await prisma.refreshSession.deleteMany({
            where: { userId },
          });
        } finally {
          if (userId !== undefined) {
            await prisma.user.deleteMany({
              where: { id: userId },
            });
          }
        }
      }
    });

    it('/logout (POST) - should successfuly logout user', async () => {
      let userId: number | undefined;
      try {
        const hashedPassword = await bcrypt.hash('123456', 10);
        const user = await prisma.user.create({
          data: {
            name: 'A user',
            email: `user${randomUUID()}@test.com`,
            password: hashedPassword,
            role: Role.USER,
          },
        });

        userId = user.id;

        const loginDto: LoginDto = {
          email: user.email,
          password: '123456',
        };

        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send(loginDto)
          .expect(201);

        const cookies: unknown = response.headers['set-cookie'];

        if (!isStringArray(cookies)) {
          throw new Error('Invalid Set-Cookie header');
        }

        const refreshCookie = cookies.find((cookie) =>
          cookie.startsWith('refresh_token='),
        );

        if (!refreshCookie) {
          throw new Error('Refresh token cookie was not returned');
        }

        const refreshCookieHeader = refreshCookie.split(';')[0];

        if (!refreshCookieHeader) {
          throw new Error('Invalid refresh token cookie format');
        }

        await request(app.getHttpServer())
          .post('/auth/logout')
          .set('Cookie', refreshCookieHeader)
          .expect(201);

        const session = await prisma.refreshSession.findFirst({
          where: { userId },
        });
        expect(session).not.toBeNull();
        expect(session?.revokedAt).not.toBeNull();
      } finally {
        try {
          await prisma.refreshSession.deleteMany({
            where: { userId },
          });
        } finally {
          if (userId !== undefined) {
            await prisma.user.deleteMany({
              where: { id: userId },
            });
          }
        }
      }
    });

    it('/logout (POST) - should return 401 after logout', async () => {
      let userId: number | undefined;
      try {
        const hashedPassword = await bcrypt.hash('123456', 10);
        const user = await prisma.user.create({
          data: {
            name: 'A user',
            email: `user${randomUUID()}@test.com`,
            password: hashedPassword,
            role: Role.USER,
          },
        });

        userId = user.id;

        const loginDto: LoginDto = {
          email: user.email,
          password: '123456',
        };

        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send(loginDto)
          .expect(201);

        const cookies: unknown = response.headers['set-cookie'];

        if (!isStringArray(cookies)) {
          throw new Error('Invalid Set-Cookie header');
        }

        const refreshCookie = cookies.find((cookie) =>
          cookie.startsWith('refresh_token='),
        );

        if (!refreshCookie) {
          throw new Error('Refresh token cookie was not returned');
        }

        const refreshCookieHeader = refreshCookie.split(';')[0];

        if (!refreshCookieHeader) {
          throw new Error('Invalid refresh token cookie format');
        }

        await request(app.getHttpServer())
          .post('/auth/logout')
          .set('Cookie', refreshCookieHeader)
          .expect(201);

        await request(app.getHttpServer())
          .post('/auth/refresh')
          .set('Cookie', refreshCookieHeader)
          .expect(401);

        const session = await prisma.refreshSession.findFirst({
          where: { userId },
        });
        expect(session).not.toBeNull();
        expect(session?.revokedAt).not.toBeNull();
      } finally {
        try {
          await prisma.refreshSession.deleteMany({
            where: { userId },
          });
        } finally {
          if (userId !== undefined) {
            await prisma.user.deleteMany({
              where: { id: userId },
            });
          }
        }
      }
    });
  });

  afterEach(async () => {
    await app.close();
  });
});
