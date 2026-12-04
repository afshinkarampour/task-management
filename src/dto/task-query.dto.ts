import { IntersectionType } from '@nestjs/mapped-types';
import { PaginationDto } from './pagination.dto';
import { TaskFilterDto } from './task-filter.dto';
import { TaskSortDto } from './task-sort.dto';

export class TaskQueryDto extends IntersectionType(
  PaginationDto,
  TaskFilterDto,
  TaskSortDto,
) {}
