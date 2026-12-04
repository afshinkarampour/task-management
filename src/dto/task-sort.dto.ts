import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn } from 'class-validator';

export enum TaskSortField {
  CREATED_AT = 'createdAt',
  USER_ID = 'userId',
  TITLE = 'title',
  COMPLETED = 'completed',
}

export class TaskSortDto {
  @ApiPropertyOptional()
  @IsEnum(TaskSortField, {
    message:
      'sortBy must be one of the following values: createdAt, userId, title, completed',
  })
  sortBy: TaskSortField = TaskSortField.CREATED_AT;

  @ApiPropertyOptional({ default: 'desc' })
  @IsIn(['asc', 'desc'], {
    message: 'sortOrder must be either "asc" or "desc"',
  })
  sortOrder: 'asc' | 'desc' = 'desc';
}
