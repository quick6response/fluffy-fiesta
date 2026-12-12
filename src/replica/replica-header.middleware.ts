import type { IncomingMessage, ServerResponse } from 'node:http';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import { ReplicaService } from './replica.service.js';

@Injectable()
export class ReplicaHeaderMiddleware implements NestMiddleware<
  IncomingMessage,
  ServerResponse
> {
  constructor(private readonly replica: ReplicaService) {}

  use(
    _request: IncomingMessage,
    response: ServerResponse,
    next: () => void,
  ): void {
    response.setHeader('X-Wallet-Replica', this.replica.id);
    next();
  }
}
