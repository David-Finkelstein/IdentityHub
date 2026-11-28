import { Severity } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class PublicCreateTicketDto {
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

  @IsOptional()
  @IsEnum(Severity)
  severity?: Severity;

  @IsOptional()
  @IsString()
  @MinLength(1)
  assigneeAccountId?: string;
}