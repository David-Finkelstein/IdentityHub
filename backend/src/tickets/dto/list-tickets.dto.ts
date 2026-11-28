import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { TICKET_LIST_MAX_LIMIT } from '../tickets.constants';

export class ListTicketsDto {
  @IsString()
  @MinLength(1)
  projectKey!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(TICKET_LIST_MAX_LIMIT)
  limit?: number = 10;

  @IsOptional()
  @IsIn(['createdAt', 'severity', 'status'])
  sortBy?: 'createdAt' | 'severity' | 'status' = 'createdAt';

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'desc';

  /** When false, return cached DB rows without calling Jira for status refresh. */
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  refresh?: boolean = true;
}