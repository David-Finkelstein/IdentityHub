import {
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { AUTH_COOKIE } from './auth.constants';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  const prisma = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };
  const jwt = {
    sign: jest.fn().mockReturnValue('signed-jwt'),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
      ],
    }).compile();
    service = module.get(AuthService);
  });

  it('issues a JWT with sub and email', () => {
    const token = service.issueSessionToken('user-1', 'alice@example.com');
    expect(jwt.sign).toHaveBeenCalledWith({
      sub: 'user-1',
      email: 'alice@example.com',
    });
    expect(token).toBe('signed-jwt');
  });

  it('sets httpOnly auth cookie', () => {
    const res = { cookie: jest.fn() } as unknown as Response;
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'test';
    service.setAuthCookie(res, 'tok');
    expect(res.cookie).toHaveBeenCalledWith(
      AUTH_COOKIE,
      'tok',
      expect.objectContaining({ httpOnly: true, sameSite: 'lax', secure: false }),
    );
    process.env.NODE_ENV = prev;
  });

  it('uses secure cookies in production', () => {
    const res = { cookie: jest.fn() } as unknown as Response;
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    service.setAuthCookie(res, 'tok');
    expect(res.cookie).toHaveBeenCalledWith(
      AUTH_COOKIE,
      'tok',
      expect.objectContaining({ secure: true }),
    );
    process.env.NODE_ENV = prev;
  });

  it('clears auth cookie', () => {
    const res = { clearCookie: jest.fn() } as unknown as Response;
    service.clearAuthCookie(res);
    expect(res.clearCookie).toHaveBeenCalledWith(
      AUTH_COOKIE,
      expect.objectContaining({ httpOnly: true }),
    );
  });

  it('registers a new user with hashed password', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(async ({ data }) => ({
      id: 'u-new',
      email: data.email,
      name: data.name,
      passwordHash: data.passwordHash,
    }));

    const user = await service.register(
      'new@example.com',
      'Str0ng!pass',
      'New User',
    );

    expect(prisma.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: 'new@example.com',
        name: 'New User',
        passwordHash: expect.not.stringMatching('Str0ng!pass'),
      }),
    });
    expect(user.id).toBe('u-new');
  });

  it('rejects duplicate email on register', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'existing' });
    await expect(
      service.register('dup@example.com', 'Str0ng!pass'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('validates correct credentials', async () => {
    const { hash } = await import('bcrypt');
    const realHash = await hash('Correct1!', 4);
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'alice@example.com',
      passwordHash: realHash,
    });

    const user = await service.validateUser('alice@example.com', 'Correct1!');
    expect(user.id).toBe('u1');
  });

  it('rejects unknown email', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(
      service.validateUser('missing@example.com', 'any'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects wrong password', async () => {
    const { hash } = await import('bcrypt');
    const realHash = await hash('Correct1!', 4);
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'alice@example.com',
      passwordHash: realHash,
    });

    await expect(
      service.validateUser('alice@example.com', 'Wrong1!!!'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('returns profile with Jira integration flags', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'alice@example.com',
      name: 'Alice',
      jiraIntegration: {
        id: 'j1',
        siteUrl: 'https://acme.atlassian.net',
        jiraEmail: 'alice@example.com',
      },
    });

    const profile = await service.getProfile('u1');

    expect(profile).toEqual({
      id: 'u1',
      email: 'alice@example.com',
      name: 'Alice',
      hasJiraIntegration: true,
      jiraSiteUrl: 'https://acme.atlassian.net',
      jiraEmail: 'alice@example.com',
    });
  });

  it('returns profile without Jira when not connected', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'alice@example.com',
      name: null,
      jiraIntegration: null,
    });

    const profile = await service.getProfile('u1');

    expect(profile.hasJiraIntegration).toBe(false);
    expect(profile.jiraSiteUrl).toBeNull();
  });

  it('throws when profile user missing', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.getProfile('ghost')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});