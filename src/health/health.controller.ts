import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ReplicaService } from '../replica/replica.service.js';
import { HealthService } from './health.service.js';

@Controller('health')
export class HealthController {
  constructor(
    private readonly healthService: HealthService,
    private readonly replica: ReplicaService,
  ) {}

  @Get()
  async check(): Promise<{ status: 'ok'; replica: string }> {
    if (!(await this.healthService.isDatabaseReady())) {
      throw new ServiceUnavailableException('Database unavailable');
    }
    return { status: 'ok', replica: this.replica.id };
  }
}
