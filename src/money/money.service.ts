import { Injectable } from '@nestjs/common';
import {
  DECIMAL_AMOUNT_PATTERN,
  FRACTION_DIGITS,
  MINOR_UNITS_PER_MAJOR,
} from './money.constants.js';

@Injectable()
export class MoneyService {
  formatMinor(value: bigint): string {
    const abs = value < 0n ? -value : value;
    const sign = value < 0n ? '-' : '';
    const whole = abs / MINOR_UNITS_PER_MAJOR;
    const fraction = String(abs % MINOR_UNITS_PER_MAJOR).padStart(
      FRACTION_DIGITS,
      '0',
    );

    return `${sign}${whole}.${fraction}`;
  }

  parseMinor(value: string): bigint | null {
    if (value !== value.trim() || !DECIMAL_AMOUNT_PATTERN.test(value)) {
      return null;
    }

    const [whole, fraction = ''] = value.split('.');
    const minor =
      BigInt(whole) * MINOR_UNITS_PER_MAJOR +
      BigInt(fraction.padEnd(FRACTION_DIGITS, '0'));

    return minor > 0n ? minor : null;
  }
}
