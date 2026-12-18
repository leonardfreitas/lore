#!/bin/bash
set -euo pipefail

# ./deploy.sh staging, or production: builds the worker and runs it on its host with Docker, with the settings in
# .env.staging or .env.production, which .env.example shows the shape of. The host needs Docker and SSH, nothing else.
ENV_FILE=".env.${1:-staging}"

if [ ! -f "$ENV_FILE" ]; then
  echo "Environment file $ENV_FILE not found!"
  exit 1
fi

# `set -a` and source, rather than `export $(... | xargs)`: xargs splits on whitespace and eats quotes, so a value
# with a space or a parenthesis would arrive mangled.
set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

# Every setting is required rather than defaulted: a missing PRUNE_SCHEDULE_STATE turning a job on or off during a
# routine deployment is the surprise this script exists to prevent.
: "${API_URL:?not set in $ENV_FILE}"
: "${WORKER_TOKEN:?not set in $ENV_FILE}"
: "${PRUNE_SCHEDULE_STATE:?not set in $ENV_FILE, ENABLED or DISABLED}"
: "${DEPLOY_HOST:?not set in $ENV_FILE, an SSH destination such as deploy@203.0.113.10}"
: "${DEPLOY_PATH:?not set in $ENV_FILE, a folder on the host such as /opt/worker}"

pnpm build

# The host gets the bundle, the image's recipe and this environment's settings as its .env, and nothing else.
ssh "$DEPLOY_HOST" "mkdir -p '$DEPLOY_PATH/dist'"
rsync -az dist/main.mjs "$DEPLOY_HOST:$DEPLOY_PATH/dist/main.mjs"
rsync -az Dockerfile compose.yml "$DEPLOY_HOST:$DEPLOY_PATH/"
rsync -az "$ENV_FILE" "$DEPLOY_HOST:$DEPLOY_PATH/.env"

ssh "$DEPLOY_HOST" "cd '$DEPLOY_PATH' && docker compose up -d --build"
