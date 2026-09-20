# Database Guidelines

Database access uses `mysql2/promise`; there is no ORM. Connection/configuration is centralized in modules such as `mysql-mcp/src/mysql-client.ts` and `stock-data-mcp/src/db.ts`.

Use parameterized placeholders and readable SQL. `mysql-mcp/src/sql-guard.ts` validates read-only SQL before execution; never interpolate user input. Enforce configured row and timeout limits. Schema scripts such as `stock-data-mcp/docs/mysql-init.sql` use snake_case names, explicit keys, and indexes. Keep transactions in store/service layers when multiple writes must be atomic.

Do not add an ORM, broaden database permissions silently, or log credentials and connection URLs.
