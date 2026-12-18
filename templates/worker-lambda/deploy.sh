#!/bin/bash
set -euo pipefail

# ./deploy.sh staging, or production: builds the worker and deploys its stack, `<worker>-<ENV_TYPE>`, with the
# settings in .env.staging or .env.production, which .env.example shows the shape of.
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

# Every parameter is required rather than defaulted: a missing PRUNE_SCHEDULE_STATE turning the schedule on or off
# during a routine deployment is the surprise this script exists to prevent.
: "${ENV_TYPE:?not set in $ENV_FILE}"
: "${API_URL:?not set in $ENV_FILE}"
: "${WORKER_TOKEN:?not set in $ENV_FILE}"
: "${PRUNE_SCHEDULE_STATE:?not set in $ENV_FILE, ENABLED or DISABLED}"

NAME="$(node -p "require('./package.json').name")"

# The handlers are bundled by the worker's own esbuild, as CI builds them, and SAM deploys dist/ as it is: `sam build`
# would install with npm, which refuses the workspace's `catalog:` versions.
# Every value goes in literal double quotes, which SAM strips again: it re-reads the joined overrides and ends a value
# at its first space or parenthesis, silently, so a schedule such as `rate(2 hours)` would reach CloudFormation cut.
pnpm build && sam deploy \
    --parameter-overrides \
      EnvType="\"$ENV_TYPE\"" \
      ApiUrl="\"$API_URL\"" \
      WorkerToken="\"$WORKER_TOKEN\"" \
      PruneScheduleState="\"$PRUNE_SCHEDULE_STATE\"" \
    --stack-name "$NAME-$ENV_TYPE" \
    --capabilities CAPABILITY_IAM
