# Running a worker in Docker

## Rule

Bundle the worker into `dist/main.mjs` and run it in Docker: the `Dockerfile` copies the bundle into `node` on Alpine
and installs nothing, and `compose.yml` restarts it unless it was stopped.

`deploy.sh` copies the bundle, the `Dockerfile`, `compose.yml` and the settings to `DEPLOY_HOST:DEPLOY_PATH`, and runs
`docker compose up -d --build` there.

## Rationale

The image carries its own Node, so the host needs only Docker, and the restart policy brings the worker back after a
crash or a reboot.

## Applies to

The `Dockerfile`, `compose.yml` and `deploy.sh` in a worker of kind `vps`.

## Examples

```
✅  COPY dist/main.mjs ./                 the bundle, nothing installed
❌  RUN pnpm install                       the host resolving dependencies
```

## Enforcement

**CI.** The image is built from the bundle where Docker runs Linux containers.
