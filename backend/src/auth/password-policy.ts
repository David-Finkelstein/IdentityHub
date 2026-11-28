import type { IsStrongPasswordOptions } from 'class-validator';

export const STRONG_PASSWORD_OPTIONS: IsStrongPasswordOptions = {
  minLength: 8,
  minLowercase: 1,
  minUppercase: 1,
  minNumbers: 1,
  minSymbols: 1,
};

export const PASSWORD_STRENGTH_MESSAGE =
  'Password must be at least 8 characters and include uppercase, lowercase, a number, and a symbol';