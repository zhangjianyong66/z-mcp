# Directory Structure

The repository is a monorepo of independent Node.js ESM + TypeScript MCP servers. Each server owns `package.json`, `tsconfig.json`, `src/`, tests, and docs.

```text
<server>/
  src/index.ts          # MCP entry point and tool registration
  src/config.ts         # environment parsing and defaults
  src/types.ts          # shared domain types
  src/service.ts         # provider/domain orchestration
  src/providers/         # external-provider adapters, when needed
```

Examples: `mysql-mcp/src/index.ts`, `mysql-mcp/src/mysql-client.ts`, `stock-data-mcp/src/providers/`, and `image-mcp/src/service.ts`. Keep server-specific code in its package; use a separate package for reusable tooling. Names are descriptive lower-case/kebab-case; `index.ts` is reserved for entry points.
