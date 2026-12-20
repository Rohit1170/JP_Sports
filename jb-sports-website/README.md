# JB Sports online store

The website (`public/index.html`), admin panel (`public/admin.html`) and the server that holds all store data.

## Run it on your computer

1. Install Node.js 22 or newer.
2. In this folder: `npm install` (in PowerShell, use `npm.cmd install` if scripts are blocked)
3. Copy `.env.example` to `.env` and set `ADMIN_PASSWORD`.
4. `npm start` (or `npm.cmd start`), then open http://localhost:3000. The admin panel is at http://localhost:3000/admin.html

Customer sign-in codes are printed in the server terminal until email (SMTP) is set up in `.env`.

## Architecture

```
browser ──► server/server.js ── pages (data injected into the HTML), store API, admin API
                 │
                 ├── server/auth.js    customer sign-in by email code, sessions, account
                 ├── server/mailer.js  email over SMTP (printed to the terminal when not set up)
                 ├── server/db.js      SQLite (data/jb.sqlite): migrations, prepared statements, WAL
                 │      └── server/migrations/*.sql  schema changes, applied once each, in order
                 ├── server/store.js   catalogue, content, stock, orders (data/db.json, for now)
                 ├── server/stock.js   stock per size: checks carts, takes and returns stock
                 ├── server/photos.js  uploaded photos saved as files in data/photos/, served at /photos/
                 └── server/config.js  .env settings and shared helpers
```

| Data | Where | Why |
|---|---|---|
| Customer accounts, sign-in codes, sessions | `data/jb.sqlite` (tables `users`, `login_codes`, `sessions`) | Many small reads and writes; needs indexes and transactions |
| Catalogue, page content, stock, orders | `data/db.json` | Unchanged for now; moves into SQLite next |
| Product and homepage photos | `data/photos/` (files named by their content) | Kept out of db.json so saves stay small. Back this folder up with db.json |
| Saved addresses, wishlist, cart | The customer's browser | Moves to the account once we decide the design |

### How customer sign-in works

1. The customer enters an email. The server makes a random 6-digit code, stores only a keyed hash of it, and emails it. The code lasts 10 minutes, and only the newest code works.
2. The customer enters the code. On a match, the account is created (first time) and a session starts.
3. The session cookie holds a random 256-bit token. The database stores only its SHA-256, so a leaked database copy can't be used to sign in. Sessions last 30 days and renew while in use. Sign out deletes the session on the server.

**Limits:**
- 5 wrong tries per code.
- 45 seconds before a resend.
- 5 codes per email per 30 minutes.
- A per-connection limit on every endpoint.
- The "send code" reply is the same whether or not an account exists, so nobody can check which emails are registered.

A signed-in customer sees every order placed with their account or their (verified) email, on any device.

### UPI payments (server/upi.js)

Customers pay straight to the store's UPI ID; set it in **Admin → Settings → UPI payments**.

1. A UPI order is created as **awaiting payment** (`status: "pending"`), and its stock is held.
2. The customer scans the QR, or on a phone taps "Open UPI app". The amount and order number are already filled in.
3. The customer enters the 12-digit UPI reference (UTR). Each reference can only be used once.
4. The admin sees "UPI payments to check", finds the amount and reference in the bank app, then clicks **Payment received** (the order moves to packing) or **Not received** (the order is cancelled and its stock returned).
5. Orders with no reference are cancelled automatically when the reservation time ends.

Plain UPI can't confirm payments automatically; that needs a gateway such as Razorpay. Unpaid orders aren't counted in sales figures.

### Moving to PostgreSQL later

Only `server/db.js` and the SQL inside the modules change. The tables use standard types: integer millisecond timestamps, text and JSON text.

## Files to back up

`data/jb.sqlite` and `data/db.json`. A dated copy of `db.json` is kept in `data/backups/` each day the server starts.
