import { NotFoundException } from '@nestjs/common';
import { ApiKeysService } from './api-keys.service';

describe('ApiKeysService TTL', () => {
  const prisma = {
    apiKey: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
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

  it('rejects keys without the ih_live_ prefix', async () => {
    const result = await service.validateApiKey('wrong_prefix');
    expect(result).toBeNull();
    expect(prisma.apiKey.findFirst).not.toHaveBeenCalled();
  });

  it('rejects revoked or unknown hash matches', async () => {
    prisma.apiKey.findFirst.mockResolvedValue(null);
    expect(await service.validateApiKey('ih_live_unknown')).toBeNull();
  });

  it('isExpired treats null expiry as never expired', () => {
    expect(service.isExpired(null)).toBe(false);
    expect(service.isExpired(new Date('2099-01-01T00:00:00.000Z'))).toBe(false);
    expect(service.isExpired(new Date('2020-01-01T00:00:00.000Z'))).toBe(true);
  });

  it('generateKey uses ih_live_ prefix', () => {
    expect(service.generateKey()).toMatch(/^ih_live_[a-f0-9]{64}$/);
  });

  it('create stores hashed key and returns plaintext once', async () => {
    prisma.apiKey.create.mockImplementation(async ({ data }) => ({
      id: 'k-new',
      ...data,
    }));
    const created = await service.create('u1', 'CI token', 30);
    expect(created.plaintextKey).toMatch(/^ih_live_/);
    expect(created.keyHash).toBe(service.hashKey(created.plaintextKey));
    expect(prisma.apiKey.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'u1',
        name: 'CI token',
        expiresAt: expect.any(Date),
      }),
    });
  });

  it('revoke marks key as revoked', async () => {
    prisma.apiKey.findFirst.mockResolvedValue({ id: 'k1' });
    prisma.apiKey.update.mockResolvedValue({});
    await expect(service.revoke('u1', 'k1')).resolves.toEqual({ ok: true });
    expect(prisma.apiKey.update).toHaveBeenCalledWith({
      where: { id: 'k1' },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('revoke throws when key missing', async () => {
    prisma.apiKey.findFirst.mockResolvedValue(null);
    await expect(service.revoke('u1', 'missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('computes expiresAt from ttlDays', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-01T12:00:00.000Z'));
    expect(service.expiresAtFromTtlDays(7)?.toISOString()).toBe(
      '2026-01-08T12:00:00.000Z',
    );
    expect(service.expiresAtFromTtlDays()?.toISOString()).toBe(
      '2027-01-01T12:00:00.000Z',
    );
    jest.useRealTimers();
  });
});