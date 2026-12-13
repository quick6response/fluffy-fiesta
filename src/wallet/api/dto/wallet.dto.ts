import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class WalletTransaction {
  @Field(() => ID)
  id!: number;

  @Field()
  amount!: string;

  @Field()
  status!: string;

  @Field()
  createdAt!: Date;
}

@ObjectType()
export class WalletAccount {
  @Field(() => Int)
  id!: number;

  @Field()
  currency!: string;

  @Field()
  balance!: string;

  @Field()
  available!: string;

  @Field(() => [WalletTransaction])
  transactions!: WalletTransaction[];
}

@ObjectType()
export class MonthlyStat {
  @Field()
  month!: string;

  @Field()
  currency!: string;

  @Field()
  income!: string;

  @Field()
  expense!: string;

  @Field(() => Int)
  count!: number;
}

@ObjectType()
export class WalletUser {
  @Field()
  name!: string;

  @Field(() => [WalletAccount])
  accounts!: WalletAccount[];

  @Field(() => [MonthlyStat])
  monthlyStats!: MonthlyStat[];
}

@InputType()
export class AccountInput {
  @Field(() => Int)
  accountId!: number;

  @Field()
  amount!: string;

  @Field()
  requestId!: string;
}

@InputType()
export class TransferInput {
  @Field(() => Int)
  fromAccountId!: number;

  @Field(() => Int)
  toAccountId!: number;

  @Field()
  amount!: string;

  @Field()
  requestId!: string;
}
