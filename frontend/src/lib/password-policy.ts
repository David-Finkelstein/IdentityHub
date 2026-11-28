import { z } from 'zod';

export const PASSWORD_STRENGTH_MESSAGE =
  'Password must be at least 8 characters and include uppercase, lowercase, a number, and a symbol';

export const PASSWORD_STRENGTH_HINT =
  '8+ characters with uppercase, lowercase, a number, and a symbol';

function meetsStrongPasswordRules(password: string): boolean {
  return (
    password.length >= 8 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /\d/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}

export const strongPasswordSchema = z
  .string()
  .min(8, PASSWORD_STRENGTH_MESSAGE)
  .refine(meetsStrongPasswordRules, { message: PASSWORD_STRENGTH_MESSAGE });