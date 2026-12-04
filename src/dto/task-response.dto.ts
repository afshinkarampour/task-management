import { Exclude, Expose, Type } from 'class-transformer';
import { TaskUserResponseDto } from './task-user-response.dto';

@Exclude()
export class TaskResponseDto {
  @Expose()
  id!: number;

  @Expose()
  title!: string;

  @Expose()
  completed!: boolean;

  @Expose()
  description!: string | null;

  @Expose()
  createdAt!: Date;

  @Expose()
  @Type(() => TaskUserResponseDto)
  user!: TaskUserResponseDto;
}
