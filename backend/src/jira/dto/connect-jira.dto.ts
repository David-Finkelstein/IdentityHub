import { IsEmail, IsString, IsUrl, MinLength } from 'class-validator';

export class ConnectJiraDto {
  @IsUrl({ require_protocol: true })
  siteUrl!: string;

  @IsEmail()
  jiraEmail!: string;

  @IsString()
  @MinLength(1)
  apiToken!: string;
}