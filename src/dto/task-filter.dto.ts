import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsNumber, IsString, IsOptional } from 'class-validator';

function transformUserId(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }

  return parseInt(value, 10);
}

export class TaskFilterDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return 'Invalid value';
  })
  completed?: boolean | undefined;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Transform(({ value }) => transformUserId(value)) //@Type(() => Number)
  userId?: number | undefined;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;
}
