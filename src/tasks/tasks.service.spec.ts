jest.mock('src/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { Test, TestingModule } from '@nestjs/testing';
import { TasksService } from './tasks.service';
import { PrismaService } from 'src/prisma/prisma.service';

import { CreateTaskDto } from 'src/dto/create-task.dto';
import { UpdateTaskDto } from 'src/dto/update-task.dto';
import { TaskQueryDto } from 'src/dto/task-query.dto';
import { TaskSortField } from 'src/dto/task-sort.dto';

describe('TasksService', () => {
  let service: TasksService;
  let testingModule: TestingModule;

  // Prisma Mock
  const mockPrismaService = {
    task: {
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };

  // Test data
  const user = {
    id: 1,
    name: 'Test User',
    email: 'test@example.com',
    role: 'USER',
  };

  const task1 = {
    id: 1,
    title: 'Learn NestJS',
    description: 'Practice unit testing',
    completed: false,
    createdAt: new Date('2026-01-01T10:00:00Z'),
    user,
  };

  const task2 = {
    id: 2,
    title: 'Learn Prisma',
    description: 'Practice database queries',
    completed: true,
    createdAt: new Date('2026-01-02T10:00:00Z'),
    user,
  };

  // NestJS Testing Module
  beforeAll(async () => {
    testingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = testingModule.get<TasksService>(TasksService);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await testingModule.close();
  });

  // --------------------------------------------------
  // CREATE TASK
  // --------------------------------------------------

  describe('createTask', () => {
    const createTaskDto: CreateTaskDto = {
      title: 'Learn NestJS',
      description: 'Practice unit testing',
      userId: 1,
    };

    it('should create a task successfully', async () => {
      // Arrange
      const expectedTask = {
        id: 10,
        title: createTaskDto.title,
        description: createTaskDto.description,
        completed: false,
        userId: createTaskDto.userId,
      };

      mockPrismaService.task.create.mockResolvedValueOnce(expectedTask);

      // Act
      const result = await service.createTask(createTaskDto);

      // Assert
      expect(mockPrismaService.task.create).toHaveBeenCalledTimes(1);

      expect(mockPrismaService.task.create).toHaveBeenCalledWith({
        data: {
          title: createTaskDto.title,
          description: createTaskDto.description,
          completed: false,
          user: {
            connect: {
              id: createTaskDto.userId,
            },
          },
        },
      });

      expect(result).toEqual(expectedTask);
    });

    it('should propagate an error when Prisma create fails', async () => {
      // Arrange
      const databaseError = new Error('Error creating task');

      mockPrismaService.task.create.mockRejectedValueOnce(databaseError);

      // Act & Assert
      await expect(service.createTask(createTaskDto)).rejects.toThrow(
        'Error creating task',
      );

      expect(mockPrismaService.task.create).toHaveBeenCalledTimes(1);
    });
  });

  // --------------------------------------------------
  // UPDATE TASK
  // --------------------------------------------------

  describe('updateTask', () => {
    it('should update a task successfully', async () => {
      // Arrange
      const taskId = 10;

      const updateTaskDto: UpdateTaskDto = {
        title: 'Updated Task',
        // completed: true,
      };

      const expectedTask = {
        id: taskId,
        title: 'Updated Task',
        completed: true,
      };

      mockPrismaService.task.update.mockResolvedValueOnce(expectedTask);

      // Act
      const result = await service.updateTask(taskId, updateTaskDto);

      // Assert
      expect(mockPrismaService.task.update).toHaveBeenCalledTimes(1);

      expect(mockPrismaService.task.update).toHaveBeenCalledWith({
        where: {
          id: taskId,
        },
        data: updateTaskDto,
      });

      expect(result).toEqual(expectedTask);
    });

    it('should propagate an error when Prisma update fails', async () => {
      // Arrange
      const databaseError = new Error('Error updating task');

      mockPrismaService.task.update.mockRejectedValueOnce(databaseError);

      // Act & Assert
      await expect(
        service.updateTask(10, { title: 'Updated Task' }),
      ).rejects.toThrow('Error updating task');

      expect(mockPrismaService.task.update).toHaveBeenCalledTimes(1);
    });
  });

  // --------------------------------------------------
  // DELETE TASK
  // --------------------------------------------------

  describe('deleteTask', () => {
    it('should delete a task successfully', async () => {
      // Arrange
      const taskId = 10;

      const expectedTask = {
        id: taskId,
        title: 'Task to delete',
        completed: true,
      };

      mockPrismaService.task.delete.mockResolvedValueOnce(expectedTask);

      // Act
      const result = await service.deleteTask(taskId);

      // Assert
      expect(mockPrismaService.task.delete).toHaveBeenCalledTimes(1);

      expect(mockPrismaService.task.delete).toHaveBeenCalledWith({
        where: {
          id: taskId,
        },
      });

      expect(result).toEqual(expectedTask);
    });

    it('should propagate an error when Prisma delete fails', async () => {
      // Arrange
      const databaseError = new Error('Error deleting task');

      mockPrismaService.task.delete.mockRejectedValueOnce(databaseError);

      // Act & Assert
      await expect(service.deleteTask(10)).rejects.toThrow(
        'Error deleting task',
      );

      expect(mockPrismaService.task.delete).toHaveBeenCalledTimes(1);
    });
  });

  // --------------------------------------------------
  // GET ALL TASKS
  // --------------------------------------------------

  describe('getAllTasks', () => {
    const baseQuery: TaskQueryDto = {
      page: 1,
      limit: 10,
      sortBy: TaskSortField.CREATED_AT,
      sortOrder: 'desc',
    };

    const expectedSelect = {
      id: true,
      title: true,
      completed: true,
      description: true,
      createdAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
        },
      },
    };

    it('should return tasks with pagination metadata', async () => {
      // Arrange
      const tasks = [task1, task2];

      mockPrismaService.task.findMany.mockResolvedValueOnce(tasks);
      mockPrismaService.task.count.mockResolvedValueOnce(2);

      // Act
      const result = await service.getAllTasks(baseQuery);

      // Assert
      expect(mockPrismaService.task.findMany).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.task.count).toHaveBeenCalledTimes(1);

      expect(mockPrismaService.task.findMany).toHaveBeenCalledWith({
        select: expectedSelect,
        skip: 0,
        take: 10,
        where: {},
        orderBy: {
          createdAt: 'desc',
        },
      });

      expect(mockPrismaService.task.count).toHaveBeenCalledWith({
        where: {},
      });

      expect(result.data).toHaveLength(2);
      expect(result.data[0]).toMatchObject(task1);
      expect(result.data[1]).toMatchObject(task2);

      expect(result.meta).toEqual({
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });

    it('should calculate pagination correctly for the second page', async () => {
      // Arrange
      const query: TaskQueryDto = {
        ...baseQuery,
        page: 2,
        limit: 10,
      };

      mockPrismaService.task.findMany.mockResolvedValueOnce([task1]);
      mockPrismaService.task.count.mockResolvedValueOnce(16);

      // Act
      const result = await service.getAllTasks(query);

      // Assert
      expect(mockPrismaService.task.findMany).toHaveBeenCalledWith({
        select: expectedSelect,
        skip: 10,
        take: 10,
        where: {},
        orderBy: {
          createdAt: 'desc',
        },
      });

      expect(result.meta).toEqual({
        page: 2,
        limit: 10,
        total: 16,
        totalPages: 2,
        hasNextPage: false,
        hasPreviousPage: true,
      });
    });

    it('should filter tasks by completed and userId', async () => {
      // Arrange
      const query: TaskQueryDto = {
        ...baseQuery,
        completed: false,
        userId: 1,
      };

      mockPrismaService.task.findMany.mockResolvedValueOnce([task1]);
      mockPrismaService.task.count.mockResolvedValueOnce(1);

      // Act
      await service.getAllTasks(query);

      // Assert
      expect(mockPrismaService.task.findMany).toHaveBeenCalledWith({
        select: expectedSelect,
        skip: 0,
        take: 10,
        where: {
          completed: false,
          userId: 1,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      expect(mockPrismaService.task.count).toHaveBeenCalledWith({
        where: {
          completed: false,
          userId: 1,
        },
      });
    });

    it('should search tasks by title or description', async () => {
      // Arrange
      const query: TaskQueryDto = {
        ...baseQuery,
        search: 'nestjs',
      };

      mockPrismaService.task.findMany.mockResolvedValueOnce([task1]);
      mockPrismaService.task.count.mockResolvedValueOnce(1);

      // Act
      await service.getAllTasks(query);

      // Assert
      const expectedWhere = {
        OR: [
          {
            title: {
              contains: 'nestjs',
              mode: 'insensitive',
            },
          },
          {
            description: {
              contains: 'nestjs',
              mode: 'insensitive',
            },
          },
        ],
      };

      expect(mockPrismaService.task.findMany).toHaveBeenCalledWith({
        select: expectedSelect,
        skip: 0,
        take: 10,
        where: expectedWhere,
        orderBy: {
          createdAt: 'desc',
        },
      });

      expect(mockPrismaService.task.count).toHaveBeenCalledWith({
        where: expectedWhere,
      });
    });

    it('should combine filtering and searching conditions', async () => {
      // Arrange
      const query: TaskQueryDto = {
        ...baseQuery,
        completed: true,
        userId: 1,
        search: 'nestjs',
      };

      mockPrismaService.task.findMany.mockResolvedValueOnce([task2]);
      mockPrismaService.task.count.mockResolvedValueOnce(1);

      // Act
      await service.getAllTasks(query);

      // Assert
      expect(mockPrismaService.task.findMany).toHaveBeenCalledWith({
        select: expectedSelect,
        skip: 0,
        take: 10,
        where: {
          completed: true,
          userId: 1,
          OR: [
            {
              title: {
                contains: 'nestjs',
                mode: 'insensitive',
              },
            },
            {
              description: {
                contains: 'nestjs',
                mode: 'insensitive',
              },
            },
          ],
        },
        orderBy: {
          createdAt: 'desc',
        },
      });
    });

    it('should trim whitespace from the search term', async () => {
      // Arrange
      const query: TaskQueryDto = {
        ...baseQuery,
        search: '  nestjs  ',
      };

      mockPrismaService.task.findMany.mockResolvedValueOnce([task1]);
      mockPrismaService.task.count.mockResolvedValueOnce(1);

      // Act
      await service.getAllTasks(query);

      // Assert
      expect(mockPrismaService.task.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              {
                title: {
                  contains: 'nestjs',
                  mode: 'insensitive',
                },
              },
              {
                description: {
                  contains: 'nestjs',
                  mode: 'insensitive',
                },
              },
            ],
          },
        }),
      );
    });

    it('should sort tasks by the requested field and order', async () => {
      // Arrange
      const query: TaskQueryDto = {
        ...baseQuery,
        sortBy: TaskSortField.TITLE,
        sortOrder: 'asc',
      };

      mockPrismaService.task.findMany.mockResolvedValueOnce([task1]);
      mockPrismaService.task.count.mockResolvedValueOnce(1);

      // Act
      await service.getAllTasks(query);

      // Assert
      expect(mockPrismaService.task.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: {
            title: 'asc',
          },
        }),
      );
    });

    it('should return empty data when no tasks are found', async () => {
      // Arrange
      mockPrismaService.task.findMany.mockResolvedValueOnce([]);
      mockPrismaService.task.count.mockResolvedValueOnce(0);

      // Act
      const result = await service.getAllTasks(baseQuery);

      // Assert
      expect(result.data).toEqual([]);

      expect(result.meta).toEqual({
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });

    it('should propagate an error when findMany fails', async () => {
      // Arrange
      mockPrismaService.task.findMany.mockRejectedValueOnce(
        new Error('Error fetching tasks'),
      );
      mockPrismaService.task.count.mockResolvedValueOnce(0);

      // Act & Assert
      await expect(service.getAllTasks(baseQuery)).rejects.toThrow(
        'Error fetching tasks',
      );

      expect(mockPrismaService.task.findMany).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.task.count).toHaveBeenCalledTimes(1);
    });

    it('should propagate an error when count fails', async () => {
      // Arrange
      mockPrismaService.task.findMany.mockResolvedValueOnce([task1]);
      mockPrismaService.task.count.mockRejectedValueOnce(
        new Error('Error counting tasks'),
      );

      // Act & Assert
      await expect(service.getAllTasks(baseQuery)).rejects.toThrow(
        'Error counting tasks',
      );

      expect(mockPrismaService.task.findMany).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.task.count).toHaveBeenCalledTimes(1);
    });
  });
});
