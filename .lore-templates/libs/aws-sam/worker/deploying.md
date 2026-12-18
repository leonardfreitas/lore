# Deploying a worker to Lambda

## Rule

Describe the worker's AWS resources in `template.yaml`, for the AWS SAM CLI: one function per job, on `nodejs24.x`,
its handler in `src/handlers/`. SAM deploys `dist/` as it is (`CodeUri: dist/`). Do not run `sam build`: its esbuild
builder installs with npm, which refuses the workspace's `catalog:` versions.

Take every setting as a parameter, and mark a secret `NoEcho`. Give each schedule a `State` from a parameter that
defaults to `DISABLED`. `deploy.sh` deploys the stack `<worker>-<environment>`, and quotes every parameter it passes.

When a job must run once per item, fan it out: a scheduled function that only sends one SQS message per item, and a
second function that handles one message per run (`BatchSize: 1`), with a dead-letter queue and a visibility timeout
above the function's timeout.

## Rationale

SAM ends a parameter value at its first space or parenthesis, which is why `deploy.sh` quotes each one. A schedule
whose state defaults to `DISABLED` is what keeps a new environment's jobs off until a person switches them on.

One message per run means a slow or broken item retries and dead-letters by itself, without holding the rest back.

## Applies to

`template.yaml`, `samconfig.toml`, `deploy.sh` and `.env.example` in a worker of kind `lambda`.

## Examples

```
✅  State: !Ref PruneScheduleState          Default: DISABLED
❌  State: ENABLED                          the first deployment runs the job on real data unseen

✅  CodeUri: dist/
❌  sam build                               npm refuses catalog: versions
```

## Enforcement

**CI.** `pnpm build` bundles every handler, which is exactly what SAM deploys.
