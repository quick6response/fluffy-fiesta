import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { readServiceToken } from './app/app.config.js';
import { AppModule } from './app/app.module.js';

async function bootstrap(): Promise<void> {
  const port = Number(process.env.PORT ?? 3917);
  const token = readServiceToken();
  if (!token || !Number.isInteger(port) || port < 1 || port > 65535) {
    Logger.error(
      'Set a valid PORT and a WALLET_API_TOKEN of at least 32 characters',
      'Bootstrap',
    );
    process.exitCode = 1;
    return;
  }

  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.disable('x-powered-by');
  app.enableShutdownHooks();
  await app.listen(port);
  Logger.log(await app.getUrl(), 'Bootstrap');
}

await bootstrap();
