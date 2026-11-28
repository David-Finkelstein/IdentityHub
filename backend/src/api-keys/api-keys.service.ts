import { Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

const PREFIX = 'ih_live_';

@Injectable()
export class ApiKeysService {
  constructor(private readonly prisma: PrismaService) {}

  hashKey(plaintext: string) {
    return createHash('sha256').update(plaintext).digest('hex');
  }

  generateKey() {
    const suffix = randomBytes(32).toString('hex');
    return `${PREFIX}${suffix}`;
  }

  async list(userId: string) {
    return this.prisma.apiKey.findMany({
      where: { userId, revokedAt: null },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        lastUsedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(userId: string, name: string) {
    const plaintext = this.generateKey();
    const keyHash = this.hashKey(plaintext);
    const keyPrefix = plaintext.slice(0, 8);
    const record = await this.prisma.apiKey.create({
      data: { userId, name, keyPrefix, keyHash },
    });
    return { ...record, plaintextKey: plaintext };
  }

  async revoke(userId: string, id: string) {
    const key = await this.prisma.apiKey.findFirst({
      where: { id, userId, revokedAt: null },
    });
    if (!key) {
      throw new NotFoundException('API key not found');
    }
    await this.prisma.apiKey.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
    return { ok: true };
  }

  async validateApiKey(headerValue?: string) {
    if (!headerValue?.startsWith(PREFIX)) {
      return null;
    }
    const keyHash = this.hashKey(headerValue);
    const record = await this.prisma.apiKey.findFirst({
      where: { keyHash, revokedAt: null },
    });
    if (!record) {
      return null;
    }
    const stored = Buffer.from(record.keyHash, 'hex');
    const incoming = Buffer.from(keyHash, 'hex');
    if (
      stored.length !== incoming.length ||
      !timingSafeEqual(stored, incoming)
    ) {
      return null;
    }
    await this.prisma.apiKey.update({
      where: { id: record.id },
      data: { lastUsedAt: new Date() },
    });
    return record;
  }
}