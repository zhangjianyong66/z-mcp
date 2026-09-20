# Quality Guidelines

Each MCP package is independently type-checked and built. Before changing one, run its `npm run check`, `npm run build`, and `npm test` when available; tests use Node's built-in runner where provided.

Keep strict TypeScript types, validate environment variables at startup, use the existing MCP SDK registration pattern, and isolate external providers behind service/provider modules. Add regression tests for changed behavior and preserve public tool schemas. Avoid committed secrets, `any` used to bypass errors, SQL interpolation, swallowed provider errors, and unrelated cross-package refactors. Review input validation, error propagation, secret hygiene, resource cleanup, and build success.
