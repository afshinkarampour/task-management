import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';

import { TasksService } from './tasks.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateTaskDto } from 'src/dto/create-task.dto';
import { TaskQueryDto } from 'src/dto/task-query.dto';
import { TaskSortField } from 'src/dto/task-sort.dto';

describe('TasksService Integration Tests', () => {
  let moduleRef: TestingModule;
  let service: TasksService;
  let prisma: PrismaService;

  beforeAll(async () => {
    //------------------------
    // const databaseUrl = process.env.DATABASE_URL;

    // if (!databaseUrl) {
    //   throw new Error('DATABASE_URL is not loaded');
    // }

    // const dbUrl = new URL(databaseUrl);

    // console.log('Test Database Configuration:', {
    //   host: dbUrl.hostname,
    //   port: dbUrl.port,
    //   database: dbUrl.pathname,
    //   hasUsername: Boolean(dbUrl.username),
    //   hasPassword: Boolean(dbUrl.password),
    // });
    //---------------------------------------

    moduleRef = await Test.createTestingModule({
      providers: [TasksService, PrismaService],
    }).compile();

    await moduleRef.init();

    service = moduleRef.get<TasksService>(TasksService);
    prisma = moduleRef.get<PrismaService>(PrismaService);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  describe('createTask', () => {
    it('should create and persist a task in the database', async () => {
      // Arrange: Create a real User in the test database
      const user = await prisma.user.create({
        data: {
          name: 'Integration Test User',
          email: `integration-${randomUUID()}@example.com`,
          password: 'test-password',
        },
      });

      let createdTaskId: number | undefined;

      try {
        const dto: CreateTaskDto = {
          title: 'Integration Test Task',
          description: 'Testing real database interaction',
          userId: user.id,
        };

        // Act: Execute the real service method
        const createdTask = await service.createTask(dto);

        createdTaskId = createdTask.id;

        // Assert: Read the task independently from the database
        const savedTask = await prisma.task.findUnique({
          where: {
            id: createdTask.id,
          },
        });

        expect(savedTask).not.toBeNull();

        expect(savedTask).toMatchObject({
          id: createdTask.id,
          title: dto.title,
          description: dto.description,
          completed: false,
          userId: user.id,
        });
      } finally {
        // Cleanup: Delete only records created by this test
        if (createdTaskId !== undefined) {
          await prisma.task.delete({
            where: { id: createdTaskId },
          });
        }

        await prisma.user.delete({
          where: { id: user.id },
        });
      }
    });
  });

  describe('updateTask', () => {
    it('should update and persist a task in the database', async () => {
      // Arrange: Create a real User in the test database
      const user = await prisma.user.create({
        data: {
          name: 'Integration Test User',
          email: `integration-${randomUUID()}@example.com`,
          password: 'test-password',
        },
      });

      let createdTaskId: number | undefined;

      try {
        const dto: CreateTaskDto = {
          title: 'Integration Test Task',
          description: 'Testing real database interaction',
          userId: user.id,
        };

        // Act: Execute the real service method
        const createdTask = await service.createTask(dto);

        createdTaskId = createdTask.id;

        const updateDto = {
          title: 'Updated Task Title',
        };

        await service.updateTask(createdTask.id, updateDto);

        // Assert: Read the task independently from the database
        const savedTask = await prisma.task.findUnique({
          where: {
            id: createdTask.id,
          },
        });

        expect(savedTask).not.toBeNull();

        expect(savedTask).toMatchObject({
          id: createdTask.id,
          title: updateDto.title,
          description: dto.description,
          completed: false,
          userId: user.id,
        });
      } finally {
        try {
          if (createdTaskId !== undefined) {
            await prisma.task.deleteMany({
              where: { id: createdTaskId },
            });
          }
        } finally {
          await prisma.user.deleteMany({
            where: { id: user.id },
          });
        }
      }
    });
    it('should throw an error when updating a non-existing task', async () => {
      const nonExistingTaskId = 999999;

      const updateDto = {
        title: 'Updated Task Title',
      };

      await expect(
        service.updateTask(nonExistingTaskId, updateDto),
      ).rejects.toMatchObject({
        code: 'P2025',
      });
    });
  });

  describe('deleteTask', () => {
    it('should delete a task from the database', async () => {
      // Arrange: Create a real User in the test database
      const user = await prisma.user.create({
        data: {
          name: 'Integration Test User',
          email: `integration-${randomUUID()}@example.com`,
          password: 'test-password',
        },
      });

      let createdTaskId: number | undefined;

      try {
        const dto: CreateTaskDto = {
          title: 'Integration Test Task',
          description: 'Testing real database interaction',
          userId: user.id,
        };

        // Act: Execute the real service method
        const createdTask = await service.createTask(dto);

        createdTaskId = createdTask.id;

        await service.deleteTask(createdTask.id);

        // Assert: Read the task independently from the database
        const deletedTask = await prisma.task.findUnique({
          where: {
            id: createdTask.id,
          },
        });

        expect(deletedTask).toBeNull();
      } finally {
        try {
          if (createdTaskId !== undefined) {
            await prisma.task.deleteMany({
              where: { id: createdTaskId },
            });
          }
        } finally {
          await prisma.user.deleteMany({
            where: { id: user.id },
          });
        }
      }
    });
    it('should throw an error when deleting a non-existing task', async () => {
      const nonExistingTaskId = 999999;

      await expect(service.deleteTask(nonExistingTaskId)).rejects.toMatchObject(
        {
          code: 'P2025',
        },
      );
    });
  });

  describe('getAllTasks', () => {
    it('should return the first page of tasks with correct pagination metadata', async () => {
      // Arrange
      const baseQuery: TaskQueryDto = {
        page: 1,
        limit: 2,
        sortBy: TaskSortField.CREATED_AT,
        sortOrder: 'desc',
      };
      let userId: number | undefined;
      const createdTaskIds: number[] = [];

      try {
        const user = await prisma.user.create({
          data: {
            name: 'Integration Test User',
            email: `integration-${randomUUID()}@example.com`,
            password: 'test-password',
          },
        });

        userId = user.id;
        baseQuery.userId = user.id;

        // Create five tasks
        for (let i = 1; i <= 5; i++) {
          const createdTask = await service.createTask({
            title: `Integration Test Task${i}`,
            description: `Testing real database interaction${i}`,
            userId: user.id,
          });

          // Track each task immediately for safe cleanup
          createdTaskIds.push(createdTask.id);
        }

        // Act
        const result = await service.getAllTasks(baseQuery);

        // Assert: Pagination metadata
        expect(result.data).toHaveLength(2);
        expect(result.meta).toMatchObject({
          total: 5,
          totalPages: 3,
          hasNextPage: true,
          hasPreviousPage: false,
        });

        // Assert: Returned tasks
        expect(result.data[0]).toMatchObject({
          title: 'Integration Test Task5',
          description: 'Testing real database interaction5',
        });

        expect(result.data[1]).toMatchObject({
          title: 'Integration Test Task4',
          description: 'Testing real database interaction4',
        });
      } finally {
        // Cleanup
        if (createdTaskIds.length > 0) {
          await prisma.task.deleteMany({
            where: {
              id: {
                in: createdTaskIds,
              },
            },
          });
        }

        if (userId !== undefined) {
          await prisma.user.delete({
            where: {
              id: userId,
            },
          });
        }
      }
    });

    it('should return an empty array when the requested page is out of range', async () => {
      // Arrange
      const baseQuery: TaskQueryDto = {
        page: 4,
        limit: 2,
        sortBy: TaskSortField.CREATED_AT,
        sortOrder: 'desc',
      };
      let userId: number | undefined;
      const createdTaskIds: number[] = [];

      try {
        const user = await prisma.user.create({
          data: {
            name: 'Integration Test User',
            email: `integration-${randomUUID()}@example.com`,
            password: 'test-password',
          },
        });

        userId = user.id;
        baseQuery.userId = user.id;

        // Create five tasks
        for (let i = 1; i <= 5; i++) {
          const createdTask = await service.createTask({
            title: `Integration Test Task${i}`,
            description: `Testing real database interaction${i}`,
            userId: user.id,
          });

          // Track each task immediately for safe cleanup
          createdTaskIds.push(createdTask.id);
        }

        // Act
        const result = await service.getAllTasks(baseQuery);

        // Assert: Pagination metadata
        expect(result.data).toEqual([]);
        expect(result.meta.total).toBe(5);
        expect(result.meta.totalPages).toBe(3);
        expect(result.meta.hasNextPage).toBe(false);
        expect(result.meta.hasPreviousPage).toBe(true);
      } finally {
        // Cleanup
        if (createdTaskIds.length > 0) {
          await prisma.task.deleteMany({
            where: {
              id: {
                in: createdTaskIds,
              },
            },
          });
        }

        if (userId !== undefined) {
          await prisma.user.delete({
            where: {
              id: userId,
            },
          });
        }
      }
    });

    it('should return only completed tasks when completed is true', async () => {
      // Arrange
      const baseQuery: TaskQueryDto = {
        page: 1,
        limit: 10,
        sortBy: TaskSortField.CREATED_AT,
        sortOrder: 'desc',
        completed: true,
      };
      let userId: number | undefined;
      const createdTaskIds: number[] = [];

      try {
        const user = await prisma.user.create({
          data: {
            name: 'Integration Test User',
            email: `integration-${randomUUID()}@example.com`,
            password: 'test-password',
          },
        });

        userId = user.id;

        // Create five tasks
        for (let i = 1; i <= 5; i++) {
          const createdTask = await service.createTask({
            title: `Integration Test Task${i}`,
            description: `Testing real database interaction${i}`,
            userId: user.id,
          });

          //Edit completed to true for some of tasks
          if (i % 2 === 0) {
            await prisma.task.update({
              where: { id: createdTask.id },
              data: { completed: true },
            });
          }

          // Track each task immediately for safe cleanup
          createdTaskIds.push(createdTask.id);
        }

        // Act
        const result = await service.getAllTasks(baseQuery);

        // Assert: Pagination metadata
        expect(result.data).toHaveLength(2);

        expect(result.data.every((task) => task.completed === true)).toBe(true);

        // Assert: Returned tasks
        expect(result.data[0]).toMatchObject({
          title: 'Integration Test Task4',
          description: 'Testing real database interaction4',
        });

        expect(result.data[1]).toMatchObject({
          title: 'Integration Test Task2',
          description: 'Testing real database interaction2',
        });
      } finally {
        // Cleanup
        if (createdTaskIds.length > 0) {
          await prisma.task.deleteMany({
            where: {
              id: {
                in: createdTaskIds,
              },
            },
          });
        }

        if (userId !== undefined) {
          await prisma.user.delete({
            where: {
              id: userId,
            },
          });
        }
      }
    });

    it('should return only tasks of User 1', async () => {
      // Arrange
      let userId1: number | undefined;
      let userId2: number | undefined;
      const createdTaskIds: number[] = [];

      try {
        for (let i = 1; i <= 2; i++) {
          const user = await prisma.user.create({
            data: {
              name: 'Integration Test User',
              email: `integration-${randomUUID()}@example.com`,
              password: 'test-password',
            },
          });

          if (i === 1) {
            userId1 = user.id;
          } else {
            userId2 = user.id;
          }
        }

        if (userId1 === undefined || userId2 === undefined) {
          throw new Error('Failed to create test users');
        }

        const baseQuery: TaskQueryDto = {
          page: 1,
          limit: 10,
          sortBy: TaskSortField.CREATED_AT,
          sortOrder: 'desc',
          userId: userId1,
        };

        // Create five tasks
        for (let i = 1; i <= 5; i++) {
          const createdTask = await service.createTask({
            title: `Integration Test Task${i}`,
            description: `Testing real database interaction${i}`,
            userId: i % 2 === 0 ? userId1 : userId2,
          });

          // Track each task immediately for safe cleanup
          createdTaskIds.push(createdTask.id);
        }

        // Act
        const result = await service.getAllTasks(baseQuery);

        // Assert: Pagination metadata
        expect(result.data).toHaveLength(2);

        // Assert: Returned tasks
        expect(result.data[0]).toMatchObject({
          title: 'Integration Test Task4',
          description: 'Testing real database interaction4',
        });

        expect(result.data[1]).toMatchObject({
          title: 'Integration Test Task2',
          description: 'Testing real database interaction2',
        });
      } finally {
        // Cleanup
        if (createdTaskIds.length > 0) {
          await prisma.task.deleteMany({
            where: {
              id: {
                in: createdTaskIds,
              },
            },
          });
        }

        if (userId1 !== undefined) {
          await prisma.user.delete({
            where: {
              id: userId1,
            },
          });
        }
        if (userId2 !== undefined) {
          await prisma.user.delete({
            where: {
              id: userId2,
            },
          });
        }
      }
    });

    it('should return only tasks matching the search term in title or description', async () => {
      // Arrange
      const baseQuery: TaskQueryDto = {
        page: 1,
        limit: 10,
        sortBy: TaskSortField.CREATED_AT,
        sortOrder: 'desc',
        search: '   dEmo    ',
      };
      let userId: number | undefined;
      const createdTaskIds: number[] = [];

      try {
        const user = await prisma.user.create({
          data: {
            name: 'Integration Test User',
            email: `integration-${randomUUID()}@example.com`,
            password: 'test-password',
          },
        });

        userId = user.id;

        // Create two tasks whithout 'demo'
        for (let i = 1; i <= 2; i++) {
          const createdTask = await service.createTask({
            title: `Integration Test Task${i}`,
            description: `Testing real database interaction${i}`,
            userId: user.id,
          });

          // Track each task immediately for safe cleanup
          createdTaskIds.push(createdTask.id);
        }

        // Create two tasks whit 'demo' in title
        for (let i = 3; i <= 4; i++) {
          const createdTask = await service.createTask({
            title: `Integration Test Task Demo ${i}`,
            description: `Testing real database interaction${i}`,
            userId: user.id,
          });

          // Track each task immediately for safe cleanup
          createdTaskIds.push(createdTask.id);
        }

        // Create two tasks whit 'demo' in description
        for (let i = 5; i <= 6; i++) {
          const createdTask = await service.createTask({
            title: `Integration Test Task${i}`,
            description: `Testing real database interaction deMO ${i}`,
            userId: user.id,
          });

          // Track each task immediately for safe cleanup
          createdTaskIds.push(createdTask.id);
        }

        // Act
        const result = await service.getAllTasks(baseQuery);

        // Assert: Pagination metadata
        expect(result.data).toHaveLength(4);

        // Assert: Returned tasks
        expect(result.data[0]).toMatchObject({
          title: 'Integration Test Task6',
          description: 'Testing real database interaction deMO 6',
        });

        expect(result.data[1]).toMatchObject({
          title: 'Integration Test Task5',
          description: 'Testing real database interaction deMO 5',
        });

        expect(result.data[2]).toMatchObject({
          title: 'Integration Test Task Demo 4',
          description: 'Testing real database interaction4',
        });

        expect(result.data[3]).toMatchObject({
          title: 'Integration Test Task Demo 3',
          description: 'Testing real database interaction3',
        });
      } finally {
        // Cleanup
        if (createdTaskIds.length > 0) {
          await prisma.task.deleteMany({
            where: {
              id: {
                in: createdTaskIds,
              },
            },
          });
        }

        if (userId !== undefined) {
          await prisma.user.delete({
            where: {
              id: userId,
            },
          });
        }
      }
    });

    it('should return tasks sorted by createdAt in ascending order', async () => {
      // Arrange
      const baseQuery: TaskQueryDto = {
        page: 1,
        limit: 10,
        sortBy: TaskSortField.CREATED_AT,
        sortOrder: 'asc',
      };
      let userId: number | undefined;
      const createdTaskIds: number[] = [];

      try {
        const user = await prisma.user.create({
          data: {
            name: 'Integration Test User',
            email: `integration-${randomUUID()}@example.com`,
            password: 'test-password',
          },
        });

        userId = user.id;
        baseQuery.userId = user.id;

        // Create five tasks
        for (let i = 1; i <= 5; i++) {
          const createdTask = await service.createTask({
            title: `Integration Test Task${i}`,
            description: `Testing real database interaction${i}`,
            userId: user.id,
          });

          // Track each task immediately for safe cleanup
          createdTaskIds.push(createdTask.id);
        }

        // Act
        const result = await service.getAllTasks(baseQuery);

        // Assert
        expect(result.data).toHaveLength(5);

        const createdAtDates = result.data.map((task) =>
          new Date(task.createdAt).getTime(),
        );

        expect(createdAtDates).toEqual(
          [...createdAtDates].sort((a, b) => a - b),
        );

        expect(result.data[0]).toMatchObject({
          title: 'Integration Test Task1',
          description: 'Testing real database interaction1',
        });

        expect(result.data[1]).toMatchObject({
          title: 'Integration Test Task2',
          description: 'Testing real database interaction2',
        });
        expect(result.data[2]).toMatchObject({
          title: 'Integration Test Task3',
          description: 'Testing real database interaction3',
        });

        expect(result.data[3]).toMatchObject({
          title: 'Integration Test Task4',
          description: 'Testing real database interaction4',
        });

        expect(result.data[4]).toMatchObject({
          title: 'Integration Test Task5',
          description: 'Testing real database interaction5',
        });
      } finally {
        // Cleanup
        if (createdTaskIds.length > 0) {
          await prisma.task.deleteMany({
            where: {
              id: {
                in: createdTaskIds,
              },
            },
          });
        }

        if (userId !== undefined) {
          await prisma.user.delete({
            where: {
              id: userId,
            },
          });
        }
      }
    });

    it('should return tasks sorted by title in ascending order', async () => {
      // Arrange
      const baseQuery: TaskQueryDto = {
        page: 1,
        limit: 10,
        sortBy: TaskSortField.TITLE,
        sortOrder: 'asc',
      };
      let userId: number | undefined;
      const createdTaskIds: number[] = [];

      try {
        const user = await prisma.user.create({
          data: {
            name: 'Integration Test User',
            email: `integration-${randomUUID()}@example.com`,
            password: 'test-password',
          },
        });

        userId = user.id;
        baseQuery.userId = user.id;

        let title = '';
        // Create five tasks
        for (let i = 1; i <= 5; i++) {
          if (i === 1) title = 'Apple';
          else if (i === 2) title = 'Banana';
          else if (i === 3) title = 'Mango';
          else if (i === 4) title = 'Orange';
          else if (i === 5) title = 'Zebra';
          const createdTask = await service.createTask({
            title,
            description: `Testing real database interaction${i}`,
            userId: user.id,
          });

          // Track each task immediately for safe cleanup
          createdTaskIds.push(createdTask.id);
        }

        // Act
        const result = await service.getAllTasks(baseQuery);

        // Assert
        expect(result.data).toHaveLength(5);

        const createdAtDates = result.data.map((task) =>
          new Date(task.createdAt).getTime(),
        );

        expect(createdAtDates).toEqual(
          [...createdAtDates].sort((a, b) => a - b),
        );

        expect(result.data[0]).toMatchObject({
          title: 'Apple',
          description: 'Testing real database interaction1',
        });

        expect(result.data[1]).toMatchObject({
          title: 'Banana',
          description: 'Testing real database interaction2',
        });
        expect(result.data[2]).toMatchObject({
          title: 'Mango',
          description: 'Testing real database interaction3',
        });

        expect(result.data[3]).toMatchObject({
          title: 'Orange',
          description: 'Testing real database interaction4',
        });

        expect(result.data[4]).toMatchObject({
          title: 'Zebra',
          description: 'Testing real database interaction5',
        });
      } finally {
        // Cleanup
        if (createdTaskIds.length > 0) {
          await prisma.task.deleteMany({
            where: {
              id: {
                in: createdTaskIds,
              },
            },
          });
        }

        if (userId !== undefined) {
          await prisma.user.delete({
            where: {
              id: userId,
            },
          });
        }
      }
    });

    it('should filter, search, sort, and paginate tasks correctly', async () => {
      // Arrange
      const query: TaskQueryDto = {
        page: 1,
        limit: 2,
        completed: true,
        search: 'Backend',
        sortBy: TaskSortField.TITLE,
        sortOrder: 'desc',
      };
      let userId: number | undefined;
      const createdTaskIds: number[] = [];

      try {
        const user = await prisma.user.create({
          data: {
            name: 'Integration Test User',
            email: `integration-${randomUUID()}@example.com`,
            password: 'test-password',
          },
        });

        userId = user.id;

        let title = '';
        let description = '';
        // Create 6 tasks
        for (let i = 1; i <= 6; i++) {
          if (i === 1) {
            title = 'Alpha Project';
            description = 'Backend development';
          } else if (i === 2) {
            title = 'Beta Project';
            description = 'Frontend development';
          } else if (i === 3) {
            title = 'Gamma Project';
            description = 'Backend testing';
          } else if (i === 4) {
            title = 'Delta Project';
            description = 'Backend security';
          } else if (i === 5) {
            title = 'Epsilon Project';
            description = 'Database testing';
          } else if (i === 6) {
            title = 'Zeta Project';
            description = 'Backend deployment';
          }
          const createdTask = await service.createTask({
            title,
            description,
            userId: user.id,
          });

          if (i !== 3) {
            await prisma.task.update({
              where: { id: createdTask.id },
              data: { completed: true },
            });
          }

          // Track each task immediately for safe cleanup
          createdTaskIds.push(createdTask.id);
        }

        // Act
        const result = await service.getAllTasks(query);

        // Assert
        expect(result.data).toHaveLength(2);

        expect(result.meta).toMatchObject({
          total: 3,
          totalPages: 2,
          hasNextPage: true,
          hasPreviousPage: false,
        });

        expect(
          result.data.every(
            (task) =>
              task.completed === true &&
              (task.title.toLowerCase().includes('backend') ||
                task.description?.toLowerCase().includes('backend')),
          ),
        ).toBe(true);

        expect(result.data[0]).toMatchObject({
          title: 'Zeta Project',
          description: 'Backend deployment',
        });

        expect(result.data[1]).toMatchObject({
          title: 'Delta Project',
          description: 'Backend security',
        });
      } finally {
        // Cleanup
        if (createdTaskIds.length > 0) {
          await prisma.task.deleteMany({
            where: {
              id: {
                in: createdTaskIds,
              },
            },
          });
        }

        if (userId !== undefined) {
          await prisma.user.delete({
            where: {
              id: userId,
            },
          });
        }
      }
    });
  });
});
