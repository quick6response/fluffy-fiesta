import { Injectable } from '@nestjs/common';

@Injectable()
export class ReplicaService {
  readonly id: string;

  constructor() {
    const id = (process.env.INSTANCE_ID ?? process.env.HOSTNAME ?? '').trim();
    this.id = /^[A-Za-z0-9._-]{1,80}$/.test(id) ? id : 'standalone';
  }
}
