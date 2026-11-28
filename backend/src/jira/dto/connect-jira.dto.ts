import { IsEmail, IsString, IsUrl, MinLength, Validate } from 'class-validator';
import { AllowedJiraSiteUrlConstraint } from './jira-site-url.validator';

export class ConnectJiraDto {
  @IsUrl({ require_protocol: true })
  @Validate(AllowedJiraSiteUrlConstraint)
  siteUrl!: string;

  @IsEmail()
  jiraEmail!: string;

  @IsString()
  @MinLength(1)
  apiToken!: string;
}