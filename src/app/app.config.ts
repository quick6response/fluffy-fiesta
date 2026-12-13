export function readServiceToken(): string | null {
  const token = process.env.WALLET_API_TOKEN;

  return token && token.length >= 32 ? token : null;
}
