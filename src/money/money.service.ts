import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { AMOUNT_PATTERN, FRACTION_DIGITS } from './money.constants.js';

@Injectable()
export class MoneyService {
  parseAmount(amount: string): string | null {
    if (amount.trim() !== amount || !AMOUNT_PATTERN.test(amount)) {
      return null;
    }

    return this.format(new Prisma.Decimal(amount));
  }

  format(amount: Prisma.Decimal): string {
    return amount.toFixed(FRACTION_DIGITS);
  }
}
