#!/usr/bin/env bash
set -Eeuo pipefail

IMAGE_TAG="${1:?Usage: deploy.sh <image-tag>}"
ROOT_DIR="${AZIMUTE_DEPLOY_PATH:-/opt/azimute-one}"
COMPOSE_FILE="$ROOT_DIR/compose/docker-compose.yml"
ENV_FILE="$ROOT_DIR/.env"
PREVIOUS_FILE="$ROOT_DIR/.previous-image-tag"

cd "$ROOT_DIR"
test -f "$COMPOSE_FILE" || { echo "Compose file not found: $COMPOSE_FILE" >&2; exit 1; }
test -f "$ENV_FILE" || touch "$ENV_FILE"

previous_tag="$(sed -n 's/^AZIMUTE_IMAGE_TAG=//p' "$ENV_FILE" | tail -n 1)"
if [ -n "$previous_tag" ]; then printf '%s\n' "$previous_tag" > "$PREVIOUS_FILE"; else rm -f "$PREVIOUS_FILE"; fi

set_env_value() {
  local key="$1" value="$2"
  if grep -q "^\${key}=" "$ENV_FILE"; then
    sed -i "s|^\${key}=.*|\${key}=\${value}|" "$ENV_FILE"
  else
    printf '%s=%s\n' "$key" "$value" >> "$ENV_FILE"
  fi
}

rollback() {
  local failed_status=$?
  trap - ERR
  echo "Deployment failed; attempting rollback." >&2
  if [ -s "$PREVIOUS_FILE" ]; then
    set_env_value AZIMUTE_IMAGE_TAG "$(cat "$PREVIOUS_FILE")"
    docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --remove-orphans || true
  else
    docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" down || true
  fi
  exit "$failed_status"
}
trap rollback ERR

set_env_value AZIMUTE_IMAGE_TAG "$IMAGE_TAG"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" pull
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --remove-orphans

for attempt in $(seq 1 20); do
  if docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T chart-engine wget -qO- http://127.0.0.1:8080/healthz >/dev/null; then
    echo "Azimute One chart-engine deployment healthy: $IMAGE_TAG"
    printf '%s\n' "$IMAGE_TAG" > "$ROOT_DIR/.deployed-image-tag"
    rm -f "$PREVIOUS_FILE"
    trap - ERR
    exit 0
  fi
  sleep 3
done
echo "Chart-engine did not become healthy in time." >&2
exit 1
