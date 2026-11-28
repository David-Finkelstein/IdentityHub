import { IsEmail, IsOptional, IsString, IsStrongPassword } from 'class-validator';
import {
  PASSWORD_STRENGTH_MESSAGE,
  STRONG_PASSWORD_OPTIONS,
} from '../password-policy';

export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @IsStrongPassword(STRONG_PASSWORD_OPTIONS, {
    message: PASSWORD_STRENGTH_MESSAGE,
  })
  password!: string;

  @IsOptional()
  @IsString()
  name?: string;
}