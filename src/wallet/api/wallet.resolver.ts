import { Args, Info, Mutation, Query, Resolver } from '@nestjs/graphql';
import { GraphQLError, type GraphQLResolveInfo } from 'graphql';
import type { WalletResult } from '../domain/wallet.types.js';
import { WalletService } from '../wallet.service.js';
import {
  AccountInput,
  TransferInput,
  WalletTransaction,
  WalletUser,
} from './dto/wallet.dto.js';
import { WALLET_GRAPHQL_ERRORS } from './wallet-errors.constants.js';
import { walletSelection } from './wallet.selection.js';

@Resolver()
export class WalletResolver {
  constructor(private readonly wallet: WalletService) {}

  @Query(() => WalletUser, { nullable: true })
  async user(@Args('name') name: string, @Info() info: GraphQLResolveInfo) {
    return this.unwrap(
      await this.wallet.getUserWallet(name, walletSelection(info)),
    );
  }

  @Mutation(() => WalletTransaction)
  async deposit(@Args('input') { accountId, amount, requestId }: AccountInput) {
    return this.unwrap(
      await this.wallet.postOperation({
        fromId: null,
        toId: accountId,
        amount,
        requestId,
      }),
    );
  }

  @Mutation(() => WalletTransaction)
  async withdraw(
    @Args('input') { accountId, amount, requestId }: AccountInput,
  ) {
    return this.unwrap(
      await this.wallet.postOperation({
        fromId: accountId,
        toId: null,
        amount,
        requestId,
      }),
    );
  }

  @Mutation(() => WalletTransaction)
  async transfer(
    @Args('input')
    { fromAccountId, toAccountId, amount, requestId }: TransferInput,
  ) {
    return this.unwrap(
      await this.wallet.postOperation({
        fromId: fromAccountId,
        toId: toAccountId,
        amount,
        requestId,
      }),
    );
  }

  private unwrap<T>(result: WalletResult<T>): T {
    if (result.ok) return result.value;

    const { message, code } = WALLET_GRAPHQL_ERRORS[result.code];
    throw new GraphQLError(message, { extensions: { code } });
  }
}
