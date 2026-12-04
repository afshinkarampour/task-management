import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateTaskDto } from 'src/dto/create-task.dto';
import { UpdateTaskDto } from 'src/dto/update-task.dto';
import { TaskQueryDto } from 'src/dto/task-query.dto';
import { Prisma } from '../../generated/prisma/client';
import { plainToInstance } from 'class-transformer';
import { TaskResponseDto } from 'src/dto/task-response.dto';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async getAllTasks(taskQueryDto: TaskQueryDto) {
    const { page, limit, completed, userId, search, sortBy, sortOrder } =
      taskQueryDto;

    const condition: Prisma.TaskWhereInput = {};
    if (completed !== undefined) {
      condition.completed = completed;
    }

    if (userId !== undefined) {
      condition.userId = userId;
    }

    const normalizedSearch = search?.trim();
    if (normalizedSearch) {
      condition.OR = [
        { title: { contains: normalizedSearch, mode: 'insensitive' } },
        { description: { contains: normalizedSearch, mode: 'insensitive' } },
      ];
    }

    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        select: {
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
        },
        skip: (page - 1) * limit,
        take: limit,
        where: condition,
        orderBy: {
          [sortBy]: sortOrder,
        },
      }),
      this.prisma.task.count({
        where: condition,
      }),
    ]);

    const totalPages = Math.ceil(total / limit);
    const hasNextPage = page < totalPages;
    const hasPreviousPage = page > 1;

    const serializedTasks = tasks.map((task) =>
      plainToInstance(TaskResponseDto, task),
    );

    return {
      data: serializedTasks,
      meta: { page, limit, total, totalPages, hasNextPage, hasPreviousPage },
    };
  }

  async createTask(createTaskDto: CreateTaskDto) {
    return this.prisma.task.create({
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
  }

  async updateTask(id: number, updateTaskDto: UpdateTaskDto) {
    return this.prisma.task.update({
      where: {
        id,
      },
      data: updateTaskDto,
    });
  }

  async deleteTask(id: number) {
    return this.prisma.task.delete({
      where: { id },
    });
  }
}
