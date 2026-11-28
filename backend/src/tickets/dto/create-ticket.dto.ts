import { Severity } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateTicketDto {
  @IsString()
  @MinLength(1)
  projectKey!: string;

  @IsString()
  @MinLength(1)
  title!: string;

  @IsString()
  @MinLength(1)
  description!: string;

  @IsEnum(Severity)
  severity!: Severity;

  @IsOptional()
  @IsString()
  @MinLength(1)
  assigneeAccountId?: string;
}