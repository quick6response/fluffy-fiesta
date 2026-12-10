import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ReplicaModule } from '../replica/replica.module.js';
import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';

@Module({
  imports: [PrismaModule, ReplicaModule],
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}
