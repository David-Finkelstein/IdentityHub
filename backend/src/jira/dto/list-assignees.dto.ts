import { IsString, MinLength } from 'class-validator';

export class ListAssigneesDto {
  @IsString()
  @MinLength(1)
  projectKey!: string;
}