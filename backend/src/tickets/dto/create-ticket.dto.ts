import { Severity } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateTicketDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  projectKey!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(32_768)
  description!: string;

  @IsEnum(Severity)
  severity!: Severity;

  @IsOptional()
  @IsString()
  @MinLength(1)
  assigneeAccountId?: string;
}