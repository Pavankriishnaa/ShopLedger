# Repository Guidelines

## Project Structure & Module Organization

`server.js` starts Express, serves `public/`, and mounts the API routers in `routes/`. Business logic is in `lib/`: pricing, tax, coupons, inventory, orders, Khata ledger, reports, dates, persistence, and invoice rendering. The browser app lives in `public/` (`index.html`, `css/`, and `js/`). `config.js` holds shop, tax, coupon, inventory, and port settings. `data/db.json` is the local dataset; `docs/` contains project documentation such as `architecture.svg`. Tests are in `test/`: `invoice.test.js` and `orders-ledger.test.js`.

## Build, Test, and Development Commands

- `npm install` installs the packages declared in `package.json`.
- `npm start` runs `node server.js`; the default port is 3000 and can be changed with `PORT`.
- `node --test` runs the built-in Node test suite.
- `npm test` is a placeholder that exits with “no test specified.” No build script is defined.

The server writes order, settlement, and cancellation changes to `data/db.json`. Use a disposable copy of that file for manual API work; keep automated tests on in-memory fixtures where possible.

## Coding Style & Naming Conventions

Match the existing CommonJS/Express style: two-space indentation, semicolons, single-quoted strings, and `camelCase` names. Application modules generally use `var` and callback functions; follow the local file’s established style. Route filenames are lowercase plurals, such as `routes/orders.js`; use descriptive lowercase module filenames in `lib/`. No formatter or linter configuration is present.

## Testing Guidelines

Use Node’s built-in `node:test` and `node:assert` modules; add tests as `test/<feature>.test.js`. Keep fixtures self-contained and assert expected values and important edge cases. No coverage threshold is configured. Run `node --test` before submitting; do not treat the placeholder `npm test` script as a passing check.

## Commit & Pull Request Guidelines

Git history was unavailable in this checkout, so no existing commit convention could be confirmed. Prefer short imperative messages, optionally with Conventional Commit prefixes (for example, `fix: align invoice totals with checkout`). Pull requests should explain the change, provide verification results, link related work, and include screenshots for UI changes. Billing changes should show representative HSN and coupon cases; data changes should describe their effect on `db.json`.

## Security & Configuration

`config.js` contains a hard-coded admin key. Do not copy it into logs, examples, or new documentation. Never commit real customer data from `data/db.json`.
