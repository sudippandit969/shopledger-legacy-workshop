# ShopLedger agent instructions

## Stack

- Node.js and Express 4 with body-parser; plain HTML, CSS, and browser JavaScript.
- Application data is stored in `data/db.json` and accessed through `lib/store.js`.

## Module map

- `server.js`: serves the UI, mounts API routers, and renders invoices.
- `public/`: point-of-sale UI, order history, Khata ledger, and audit views.
- `routes/`: products and coupons, orders, customers and settlements, reports and pricing preview.
- `lib/`: inventory, pricing, tax, coupons, orders, ledger, dates, invoices, reports, and JSON storage.
- `config.js`: shop information, tax slabs, coupons, inventory settings, and admin key.
- `data/db.json`: products, orders, customers, settlements, counters, and audit log.

## Commands

- `npm start` starts the server; the default port is 3000.
- `npm test` currently prints `Error: no test specified` and exits with failure; there is no configured test suite.

## Rules

- Write characterization tests before changing behavior.
- Change only the module the ticket is about.
- Tests must never touch `data/db.json`.
- Add no dependencies.
