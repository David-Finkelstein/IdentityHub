import { BadGatewayException, HttpException, Logger } from '@nestjs/common';

const log = new Logger('JiraGateway');

export function raiseJiraGateway(message: string, err: unknown): never {
  if (err instanceof HttpException) {
    throw err;
  }
  log.warn(`${message}: ${err instanceof Error ? err.message : String(err)}`);
  throw new BadGatewayException(message);
}