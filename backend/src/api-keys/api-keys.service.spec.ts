import { ApiKeysService } from './api-keys.service';

describe('ApiKeysService TTL', () => {
  const prisma = {
    apiKey: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };
  const service = new ApiKeysService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects expired keys without updating lastUsedAt', async () => {
    const past = new Date('2020-01-01T00:00:00.000Z');
    prisma.apiKey.findFirst.mockResolvedValue({
      id: 'k1',
      userId: 'u1',
      keyHash: service.hashKey('ih_live_deadbeef'),
      expiresAt: past,
    });

    const result = await service.validateApiKey('ih_live_deadbeef');

    expect(result).toBeNull();
    expect(prisma.apiKey.update).not.toHaveBeenCalled();
  });

  it('accepts keys with no expiry', async () => {
    const hash = service.hashKey('ih_live_nodeadline');
    prisma.apiKey.findFirst.mockResolvedValue({
      id: 'k2',
      userId: 'u1',
      keyHash: hash,
      expiresAt: null,
    });
    prisma.apiKey.update.mockResolvedValue({});

    const result = await service.validateApiKey('ih_live_nodeadline');

    expect(result?.id).toBe('k2');
    expect(prisma.apiKey.update).toHaveBeenCalled();
  });

  it('computes expiresAt from ttlDays', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-01T12:00:00.000Z'));
    expect(service.expiresAtFromTtlDays(7)?.toISOString()).toBe(
      '2026-01-08T12:00:00.000Z',
    );
    expect(service.expiresAtFromTtlDays()).toBeNull();
    jest.useRealTimers();
  });
});