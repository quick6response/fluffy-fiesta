import { Module } from '@nestjs/common';
import { MoneyModule } from '../money/money.module.js';
import { WalletResolver } from './api/wallet.resolver.js';
import { WalletViewMapper } from './application/wallet-view.mapper.js';
import { WalletRepository } from './persistence/wallet.repository.js';
import { WalletService } from './wallet.service.js';

@Module({
  imports: [MoneyModule],
  providers: [
    WalletResolver,
    WalletService,
    WalletRepository,
    WalletViewMapper,
  ],
})
export class WalletModule {}
