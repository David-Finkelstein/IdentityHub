import {
  Controller,
  Delete,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ConnectJiraDto } from './dto/connect-jira.dto';
import { ListAssigneesDto } from './dto/list-assignees.dto';
import { JiraIntegrationService } from './jira-integration.service';
import { JiraService } from './jira.service';

@Controller('jira')
@UseGuards(JwtAuthGuard)
export class JiraController {
  constructor(
    private readonly integration: JiraIntegrationService,
    private readonly jira: JiraService,
  ) {}

  @Post('connect')
  connect(@CurrentUser() user: AuthUser, @Body() dto: ConnectJiraDto) {
    return this.integration.connect(
      user.userId,
      dto.siteUrl,
      dto.jiraEmail,
      dto.apiToken,
    );
  }

  @Delete('disconnect')
  disconnect(@CurrentUser() user: AuthUser) {
    return this.integration.disconnect(user.userId);
  }

  @Get('projects')
  async projects(@CurrentUser() user: AuthUser) {
    const auth = await this.integration.getAuthForUser(user.userId);
    return this.jira.listProjects(auth);
  }

  @Get('assignees')
  async assignees(@CurrentUser() user: AuthUser, @Query() query: ListAssigneesDto) {
    const auth = await this.integration.getAuthForUser(user.userId);
    return this.jira.listAssignableUsers(auth, query.projectKey);
  }
}