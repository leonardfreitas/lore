# worker

The project's worker: the work its API does on a schedule, as one long-running Node process that runs each job on
its cron expression, in Docker on a host of your own. It reaches the project's data only through the API's internal
routes, with the API's `WORKER_TOKEN`; it holds no database credential.

## Running it

Copy `.env.example` to `.env`, with the API's address and the same `WORKER_TOKEN` the API's `.env` holds, then run a
job once on this machine against that API, or the whole schedule:

```sh
pnpm invoke
pnpm start
```

## Deploying

The host needs Docker and SSH access. Copy `.env.example` to `.env.staging` (and `.env.production`) with that
environment's values, `DEPLOY_HOST` and `DEPLOY_PATH` among them, then, from a shell with Bash and rsync:

```sh
./deploy.sh staging
```

It bundles the worker into `dist/main.mjs`, copies it, the `Dockerfile`, `compose.yml` and the environment's settings
to the host, and runs `docker compose up -d --build` there. A new environment starts with its jobs `DISABLED`: run
the job once with `pnpm invoke` against that API, then set `PRUNE_SCHEDULE_STATE=ENABLED` and deploy again.

## Everyday commands

| Command | Does |
|---|---|
| `pnpm invoke` | Runs the job once against the API in `.env` |
| `pnpm start` | Runs the schedule on this machine |
| `pnpm build` | Bundles the worker into `dist/main.mjs`, which the image runs |
| `pnpm test` | Runs the tests |
| `./deploy.sh <environment>` | Builds and runs the worker on its host |

## Branches

Work lands through `dev` → `staging` → `main`; `.lore/defaults/core/git.md` has the rule.

## Conventions

`.lore/features/workers/worker/` says how a worker is written and deployed, and `.lore/libs/croner/worker/` and
`.lore/libs/docker/worker/` how this one runs on its host.
