import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { CryptoService } from './crypto.service';

describe('CryptoService', () => {
  let service: CryptoService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              ENCRYPTION_KEY:
                '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
            }),
          ],
        }),
      ],
      providers: [CryptoService],
    }).compile();

    service = module.get(CryptoService);
    service.onModuleInit();
  });

  it('round-trips plaintext', () => {
    const secret = 'jira-api-token-value';
    const encrypted = service.encrypt(secret);
    expect(service.decrypt(encrypted)).toBe(secret);
  });

  it('generates unique IVs per encryption', () => {
    const a = service.encrypt('same');
    const b = service.encrypt('same');
    expect(a).not.toBe(b);
    expect(service.decrypt(a)).toBe('same');
    expect(service.decrypt(b)).toBe('same');
  });

  it('rejects tampered auth tag', () => {
    const encrypted = service.encrypt('token');
    const parts = encrypted.split(':');
    parts[1] = 'ff'.repeat(16);
    expect(() => service.decrypt(parts.join(':'))).toThrow();
  });

  it('rejects tampered ciphertext', () => {
    const encrypted = service.encrypt('token');
    const parts = encrypted.split(':');
    parts[2] = parts[2].replace(/^(.)/, (m) => (m === 'a' ? 'b' : 'a'));
    expect(() => service.decrypt(parts.join(':'))).toThrow();
  });
});