import { hostname } from 'node:os';
import { Injectable } from '@nestjs/common';

@Injectable()
export class ReplicaService {
  readonly id = hostname();
}
