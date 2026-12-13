set -eu
umask 077
for secret in /db/password /api/password /api/token; do
  if [ ! -s "$secret" ]; then
    od -An -N32 -tx1 /dev/urandom | tr -d ' \n' > "$secret.tmp"
    test "$(wc -c < "$secret.tmp")" -eq 64
    chmod 444 "$secret.tmp"
    mv "$secret.tmp" "$secret"
  fi
done
