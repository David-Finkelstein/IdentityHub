const WEAK_JWT_SECRETS = new Set([
  'change-me-in-production-use-long-random-string',
  'dev-jwt-secret-change-in-production',
]);
const WEAK_ENCRYPTION = new Set([
  'change-me-use-32-plus-char-secret-in-production',
]);

export function assertProductionSecrets(): void {
  if (process.env.NODE_ENV !== 'production') {
    return;
  }
  const jwt = process.env.JWT_SECRET ?? '';
  const enc = process.env.ENCRYPTION_KEY ?? '';
  if (jwt.length < 32 || WEAK_JWT_SECRETS.has(jwt)) {
    throw new Error('JWT_SECRET must be a strong random string (32+ chars) in production');
  }
  if (enc.length < 32 || WEAK_ENCRYPTION.has(enc)) {
    throw new Error('ENCRYPTION_KEY must be a strong random string (32+ chars) in production');
  }
}