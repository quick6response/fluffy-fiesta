import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { HealthService } from './health.service.js';

@Controller()
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get('health')
  async healthCheck() {
    if (!(await this.health.isDatabaseReady())) {
      throw new ServiceUnavailableException();
    }

    return { status: 'ok' };
  }
}
