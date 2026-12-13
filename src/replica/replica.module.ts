import { Module } from '@nestjs/common';
import { ReplicaService } from './replica.service.js';

@Module({ providers: [ReplicaService], exports: [ReplicaService] })
export class ReplicaModule {}
