import { Body, Controller, Get, Post } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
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
  @SkipThrottle()
  @Get('health')
  health() {
    return { status: 'ok' };
  }
}

/** Enabled only when `ENABLE_VALIDATION_PROBE=true` (see `app.module.ts`). */
@Controller()
export class ValidationProbeController {
  @Post('_validation_probe')
  validationProbe(@Body() _body: ValidationProbeDto) {
    return { ok: true };
  }
}