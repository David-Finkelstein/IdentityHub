import { UnauthorizedException } from '@nestjs/common';
import { ApiKeyGuard } from './api-key.guard';
import { ApiKeysService } from './api-keys.service';

describe('ApiKeyGuard', () => {
  const apiKeys = {
    validateApiKey: jest.fn(),
  };
  const guard = new ApiKeyGuard(apiKeys as unknown as ApiKeysService);

  const ctx = (header?: string) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          header: (name: string) => (name === 'x-api-key' ? header : undefined),
        }),
      }),
    }) as never;

  it('accepts a valid key and sets userId', async () => {
    apiKeys.validateApiKey.mockResolvedValue({ userId: 'u1', id: 'k1' });
    const req = { header: (n: string) => (n === 'x-api-key' ? 'ih_live_abcd' : undefined), apiKeyUserId: undefined };
    const context = {
      switchToHttp: () => ({ getRequest: () => req }),
    } as never;
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(req.apiKeyUserId).toBe('u1');
  });

  it('rejects missing key', async () => {
    apiKeys.validateApiKey.mockResolvedValue(null);
    await expect(guard.canActivate(ctx())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects unknown key', async () => {
    apiKeys.validateApiKey.mockResolvedValue(null);
    await expect(guard.canActivate(ctx('ih_live_bad'))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});