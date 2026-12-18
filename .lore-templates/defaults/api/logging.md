# Logging defaults

## Rule

Write JSON to stdout. Never write a log file. Tests run without a logger.

Log every request, and carry its id on every line, the same one returned in `X-Request-Id`. Leave the health routes
out.

Set the level from `LOG_LEVEL`:

- `error`: it broke and somebody has to look
- `warn`: it degraded and continued: a retry, a fallback, a limit reached
- `info`: an event that matters to the business
- `debug`: off in production

A handled 4xx is not an error. Only a 500 is logged as one.

## Rationale

JSON is what an aggregator expects, and stdout is what every platform collects.

Request logging exists because *did this request even arrive* is the first question in half of all investigations.
Health checks are left out because a probe every five seconds is seventeen thousand lines a day saying nothing is
wrong.

Levels carry a written rule because the names look self-explanatory and are not. When a 400 from a careless client is
logged as `error`, the error rate stops measuring health, the alert fires constantly, and someone silences the alert
that mattered.

## Applies to

Every file that logs.

## Examples

```
✅  warn   payment retried after gateway timeout
❌  error  validation failed: email must be an email
```

## Enforcement

**Configuration.** The request logging and the silenced routes are set once.

**Review only.** The level of a new log line.
