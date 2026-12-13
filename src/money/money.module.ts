import { Module } from '@nestjs/common';
import { MoneyService } from './money.service.js';

@Module({ providers: [MoneyService], exports: [MoneyService] })
export class MoneyModule {}
