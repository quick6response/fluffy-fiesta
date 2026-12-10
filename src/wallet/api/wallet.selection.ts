import { type FieldNode, type GraphQLResolveInfo, isObjectType } from 'graphql';
import { collectSubfields } from 'graphql/execution/collectFields.js';
import type { WalletSelection } from '../domain/wallet.types.js';

function selected(
  info: GraphQLResolveInfo,
  type: string,
  nodes: readonly FieldNode[],
  name: string,
) {
  const parent = info.schema.getType(type);
  if (!isObjectType(parent)) return [];
  const fields = collectSubfields(
    info.schema,
    info.fragments,
    info.variableValues,
    parent,
    nodes,
  );

  return [...fields.values()]
    .flat()
    .filter((field) => field.name.value === name);
}

export function walletSelection(info: GraphQLResolveInfo): WalletSelection {
  const accounts = selected(info, 'WalletUser', info.fieldNodes, 'accounts');
  const transactions = selected(
    info,
    'WalletAccount',
    accounts,
    'transactions',
  );
  const months = selected(info, 'WalletUser', info.fieldNodes, 'monthlyStats');

  return {
    accounts: accounts.length > 0,
    history: transactions.length > 0,
    stats: months.length > 0,
  };
}
