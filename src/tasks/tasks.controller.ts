import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseInterceptors,
  Req,
} from '@nestjs/common';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from 'src/dto/create-task.dto';
import { UpdateTaskDto } from 'src/dto/update-task.dto';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { Role } from 'generated/prisma/enums';
import { TaskQueryDto } from 'src/dto/task-query.dto';
import { LoggingInterceptor } from 'src/common/interceptors/logging.interceptor';
import {
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiExtraModels,
  getSchemaPath,
} from '@nestjs/swagger';
import { TaskResponseDto } from 'src/dto/task-response.dto';
import type { Request } from 'express';

interface RequestWithId extends Request {
  requestId: string;
}

@Roles(Role.ADMIN)
@Controller('tasks')
export class TasksController {
  constructor(private readonly taskservice: TasksService) {}

  @ApiOperation({ summary: 'Get all tasks' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'completed', required: false, type: Boolean })
  @ApiQuery({ name: 'userId', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['createdAt', 'userId', 'title', 'completed'],
  })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'] })
  @ApiExtraModels(TaskResponseDto)
  @ApiResponse({
    status: 200,
    schema: {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          properties: {
            data: {
              type: 'array',
              items: { $ref: getSchemaPath(TaskResponseDto) },
            },
            meta: {
              type: 'object',
              properties: {
                page: { type: 'integer' },
                limit: { type: 'integer' },
                total: { type: 'integer' },
                totalPages: { type: 'integer' },
                hasNextPage: { type: 'boolean' },
                hasPreviousPage: { type: 'boolean' },
              },
            },
          },
        },
      },
    },
  })
  @UseInterceptors(LoggingInterceptor)
  @Get()
  getAllTasks(@Query() taskQueryDto: TaskQueryDto, @Req() req: RequestWithId) {
    console.log('this is it: ', req.requestId);
    return this.taskservice.getAllTasks(taskQueryDto);
  }

  @Post()
  createTask(@Body() createTaskDto: CreateTaskDto) {
    return this.taskservice.createTask(createTaskDto);
  }

  @Patch(':id')
  updateTask(@Param('id') id: string, @Body() updateTaskDto: UpdateTaskDto) {
    return this.taskservice.updateTask(Number(id), updateTaskDto);
  }

  @Delete(':id')
  deleteTask(@Param('id') id: string) {
    return this.taskservice.deleteTask(Number(id));
  }
}
