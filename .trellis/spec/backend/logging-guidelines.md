# Logging Guidelines

Servers use Node `console` methods; `stock-data-mcp/src/logging.ts` provides a small helper. Use `console.error` for failures, `console.warn` for recoverable fallbacks, and `console.info`/`console.log` for meaningful lifecycle events. Avoid noisy per-row logs.

Never log API keys, passwords, cookies, authorization headers, secret-bearing SQL, or full user payloads. Include operation/provider context and the error object when diagnosing failures; redact identifiers where practical.
