# State Management

There is no frontend state-management library or UI state layer. Server state is handled inside MCP services/stores, for example `todo-mcp/src/store.ts` and `stock-data-mcp/src/portfolio-store.ts`, and is covered by backend guidance. Do not introduce frontend state terminology into these packages.
