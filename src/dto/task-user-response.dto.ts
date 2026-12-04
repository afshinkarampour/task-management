import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class TaskUserResponseDto {
  @Expose()
  id!: number;

  @Expose()
  name!: string;

  @Expose()
  email!: string;

  @Expose()
  role!: string;
}
