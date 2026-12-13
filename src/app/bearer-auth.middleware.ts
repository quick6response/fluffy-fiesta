import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import { readServiceToken } from './app.config.js';

function digest(value: string) {
  return createHash('sha256').update(value).digest();
}

@Injectable()
export class BearerAuthMiddleware implements NestMiddleware<
  IncomingMessage,
  ServerResponse
> {
  private readonly expected: Buffer | null;

  constructor() {
    const token = readServiceToken();
    this.expected = token ? digest('Bearer ' + token) : null;
  }

  use(
    request: IncomingMessage,
    response: ServerResponse,
    next: () => void,
  ): void {
    if (
      this.expected &&
      timingSafeEqual(
        digest(request.headers.authorization ?? ''),
        this.expected,
      )
    ) {
      next();
      return;
    }

    response.setHeader('WWW-Authenticate', 'Bearer');
    response.writeHead(401);
    response.end();
  }
}
