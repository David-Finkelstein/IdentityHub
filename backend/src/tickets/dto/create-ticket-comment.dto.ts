import { IsString, MaxLength, MinLength } from 'class-validator';

export class CreateTicketCommentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(32_768)
  body!: string;
}