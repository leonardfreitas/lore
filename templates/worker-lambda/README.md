# worker

The project's worker: the work its API does on a schedule, run as AWS Lambda functions, built and deployed with the
[AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html),
from a shell with Bash.
It reaches the project's data only through the API's internal routes, with the API's `WORKER_TOKEN`; it holds no
database credential.

## Running it

Copy `.env.example` to `.env`, with the API's address and the same `WORKER_TOKEN` the API's `.env` holds, then run a
job once on this machine against that API:

```sh
pnpm invoke
```

## Deploying

Copy `.env.example` to `.env.staging` (and `.env.production`) with that environment's values, then:

```sh
./deploy.sh staging
```

It bundles each handler with esbuild into `dist/` and deploys the stack `worker-staging` with SAM. A new environment starts with the schedule `DISABLED`:
invoke the function once by hand in the AWS console, then set `PRUNE_SCHEDULE_STATE=ENABLED` and deploy again.

## Everyday commands

| Command | Does |
|---|---|
| `pnpm invoke` | Runs the job once against the API in `.env` |
| `pnpm build` | Bundles each handler into `dist/`, which SAM deploys as it is |
| `pnpm test` | Runs the tests |
| `./deploy.sh <environment>` | Builds and deploys the stack |

## Branches

Work lands through `dev` → `staging` → `main`; `.lore/defaults/core/git.md` has the rule.

## Conventions

`.lore/features/workers/worker/` says how a worker is written and deployed, and `.lore/libs/aws-sam/worker/` how
this one deploys to Lambda.
