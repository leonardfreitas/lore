# Deploying a worker

## Rule

Bundle the worker with `pnpm build` into `dist/`, and deploy that bundle as it is: nothing installs a dependency where
it runs.

Deploy with `./deploy.sh <environment>`, which reads `.env.<environment>` and refuses to deploy without any of its
settings. Keep `.env.staging` and `.env.production` out of Git; `.env.example` shows their shape. Add a setting to
`.env.example`, to `deploy.sh` and to whatever else describes the deployment, together.

Start a new environment with its schedules off: run each job once by hand, see what it did, then switch them on.

## Rationale

A setting that defaults silently is the one that turns a schedule on, or off, during a routine deployment, so every
one is required. Starting with the schedules off lets a person see what the first run does to real data before it runs
on its own. One bundle means the place it runs never resolves a dependency, so what was tested is what runs.

## Applies to

`deploy.sh`, `.env.example` and the build of every worker.

## Examples

```
✅  : "${API_URL:?not set in $ENV_FILE}"
❌  API_URL=${API_URL:-https://api.example.com}

✅  a new environment's first run started by hand
❌  the first deployment running the job on real data unseen
```

## Enforcement

**CI.** `pnpm build` bundles the worker, which is exactly what is deployed. A deployment itself is checked by whoever
runs it: CI has neither a cloud account nor a host.
