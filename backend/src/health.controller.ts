import { Body, Controller, Get, Post } from '@nestjs/common';
import { IsEmail, IsString, MinLength } from 'class-validator';

class ValidationProbeDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}

@Controller()
export class HealthController {
  @Get('health')
  health() {
    return { status: 'ok' };
  }

  /** Used by tests to verify global ValidationPipe field errors. */
  @Post('_validation_probe')
  validationProbe(@Body() _body: ValidationProbeDto) {
    return { ok: true };
  }
}