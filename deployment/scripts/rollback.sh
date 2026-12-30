#!/usr/bin/env bash
set -Eeuo pipefail
ROOT_DIR="${AZIMUTE_DEPLOY_PATH:-/opt/azimute-one}"
ENV_FILE="$ROOT_DIR/.env"
COMPOSE_FILE="$ROOT_DIR/compose/docker-compose.yml"
PREVIOUS_FILE="$ROOT_DIR/.previous-image-tag"

if [ ! -s "$PREVIOUS_FILE" ]; then echo "No previous image tag is available for rollback." >&2; exit 1; fi
previous_tag="$(cat "$PREVIOUS_FILE")"
if grep -q '^AZIMUTE_IMAGE_TAG=' "$ENV_FILE"; then
  sed -i "s|^AZIMUTE_IMAGE_TAG=.*|AZIMUTE_IMAGE_TAG=$previous_tag|" "$ENV_FILE"
else
  printf 'AZIMUTE_IMAGE_TAG=%s\n' "$previous_tag" >> "$ENV_FILE"
fi
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" pull
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --remove-orphans
echo "Rolled back chart-engine to $previous_tag"
