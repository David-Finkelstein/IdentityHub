import {
  BadRequestException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { ValidationError } from 'class-validator';
import { HttpExceptionFilter } from './http-exception.filter';

describe('HttpExceptionFilter', () => {
  const filter = new HttpExceptionFilter();

  const mockHost = (res: { status: jest.Mock; json: jest.Mock }) => ({
    switchToHttp: () => ({ getResponse: () => res }),
  });

  it('formats class-validator errors', () => {
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const nested = new ValidationError();
    nested.property = 'email';
    nested.constraints = { isEmail: 'email must be an email' };
    const parent = new ValidationError();
    parent.property = 'body';
    parent.children = [nested];

    filter.catch(new BadRequestException([parent]), mockHost(res) as never);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      statusCode: 400,
      message: 'Validation failed',
      errors: { 'body.email': ['email must be an email'] },
    });
  });

  it('passes through standard HttpException objects', () => {
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    filter.catch(new NotFoundException('Ticket not found'), mockHost(res) as never);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        message: 'Ticket not found',
      }),
    );
  });

  it('wraps string HttpException responses', () => {
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const ex = new HttpException('Forbidden', 403);
    filter.catch(ex, mockHost(res) as never);
    expect(res.json).toHaveBeenCalledWith({
      statusCode: 403,
      message: 'Forbidden',
    });
  });

  it('returns 500 for unknown errors', () => {
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    filter.catch(new Error('boom'), mockHost(res) as never);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      statusCode: 500,
      message: 'Internal server error',
    });
  });
});