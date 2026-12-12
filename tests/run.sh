set -eu
# Keep mutation tests and their cleanup isolated from the developer's ledger.
export COMPOSE_PROJECT_NAME="wallet-test-$(date +%s)-$$"
export WALLET_PORT=0
trap 'docker compose down -v --rmi local --remove-orphans' EXIT
docker compose up --build -d --wait
WALLET_URL="http://$(docker compose port nginx 80)/graphql"
WALLET_API_TOKEN="$(docker compose exec -T app cat /run/wallet/token)"
export WALLET_URL WALLET_API_TOKEN
npm run test:e2e
