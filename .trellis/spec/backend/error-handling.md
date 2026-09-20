# Error Handling

MCP tool handlers validate inputs, call a service/provider, and convert failures to an MCP error response. Existing servers use contextual ordinary `Error` messages rather than a shared custom hierarchy; follow the local package pattern.

Catch errors at the tool boundary when callers need a stable response, preserve the original cause while adding operation context, and fail fast on startup/configuration errors. Provider failures must not become success-shaped empty data. Return actionable messages without secrets, SQL credentials, cookies, or access tokens. Examples: `image-mcp/src/index.ts`, `mysql-mcp/src/service.ts`, and `feishu-mcp/src/service.ts`.
