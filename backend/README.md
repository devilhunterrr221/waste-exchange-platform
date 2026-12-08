# Spareplate backend

REST API for Spareplate, built with Node.js, Express 5, MongoDB (Mongoose) and Zod validation.

## Setup

Requires Node.js 22.9 or newer.

```bash
npm install
cp .env.example .env   # optional in development
npm run dev            # http://localhost:5000
```

Without `MONGO_URI`, the API starts an embedded MongoDB that stores data in `.data/` (the binary downloads once on first run). An empty database is filled with demo data on start.

## Scripts

| Command        | What it does                                                        |
| -------------- | ------------------------------------------------------------------- |
| `npm run dev`  | Start the API and restart on file changes                           |
| `npm start`    | Start the API                                                       |
| `npm test`     | Integration tests (node:test + supertest, throwaway in-memory MongoDB) |
| `npm run seed` | Wipe the database and load demo data (stop the API first)           |

## Configuration (`.env`)

| Variable         | Default                 | Notes                                                            |
| ---------------- | ----------------------- | ---------------------------------------------------------------- |
| `MONGO_URI`      | embedded MongoDB        | Required when `NODE_ENV=production`                              |
| `JWT_SECRET`     | dev-only value          | Required when `NODE_ENV=production`                              |
| `PORT`           | `5000`                  |                                                                  |
| `CLIENT_ORIGIN`  | `http://localhost:5173` | Comma-separated frontend origins allowed to call the API (CORS)  |
| `SEED_DEMO_DATA` | `true`                  | `false` keeps an empty database empty                            |

## API

All routes are under `/api`. Errors come back as `{ message, fields? }`, where `fields` maps form fields to messages.

| Method | Path                            | Who            | Purpose                                            |
| ------ | ------------------------------- | -------------- | -------------------------------------------------- |
| GET    | `/health`                       | anyone         | Liveness check                                     |
| GET    | `/stats`                        | anyone         | Public platform figures (landing page)             |
| POST   | `/auth/register`                | anyone         | Create a donor or receiver account                 |
| POST   | `/auth/login`                   | anyone         | Start a session (httpOnly cookie)                  |
| POST   | `/auth/logout`                  | anyone         | End the session                                    |
| GET    | `/auth/me`                      | anyone         | Current user, or `null`                            |
| PUT    | `/auth/me`                      | signed in      | Update profile                                     |
| POST   | `/auth/password`                | signed in      | Change password                                    |
| GET    | `/listings`                     | anyone         | Browse open food: `q, city, diet, category, within, sort, page, limit` |
| GET    | `/listings/mine`                | donor          | Own listings with request counts: `status`         |
| GET    | `/listings/:id`                 | anyone         | Listing detail; shows more to signed-in users and the owner |
| POST   | `/listings`                     | donor          | Create a listing                                   |
| PUT    | `/listings/:id`                 | donor (owner)  | Edit an open or reserved listing                   |
| POST   | `/listings/:id/withdraw`        | donor (owner)  | Withdraw and close its open requests               |
| POST   | `/listings/:id/reservations`    | receiver       | Request food                                       |
| GET    | `/reservations`                 | signed in      | Own requests, filtered by `status`                 |
| GET    | `/reservations/:id`             | donor/receiver | Request detail with status history                 |
| POST   | `/reservations/:id/accept`      | donor          | Accept, optionally a smaller `quantity`            |
| POST   | `/reservations/:id/decline`     | donor          | Decline with an optional `reason`                  |
| POST   | `/reservations/:id/collect`     | donor          | Confirm handover with the receiver's 4-digit `code` |
| POST   | `/reservations/:id/cancel`      | donor/receiver | Cancel (a receiver at any time, a donor for a no-show) |
| GET    | `/dashboard`                    | signed in      | Role-specific overview                             |

## Rules

- **Listing status:** `open` → `reserved` → `completed`, or `expired` / `withdrawn`. Status is always recalculated from remaining quantity, expiry and requests (`src/services/listingStatus.js`).
- **Request status:** `pending` → `accepted` → `collected`, or `declined` / `cancelled` / `expired`.
- **Accepting:** stock is reserved with conditional atomic updates, so two acceptances at once can't over-reserve a listing. When nothing is left, the remaining pending requests are declined automatically.
- **Cancelling** an accepted pickup returns its quantity to the listing.
- **Background sweep:** runs every minute. It expires listings past their best-before time and lapses their pending requests.
- **Privacy:**
  - visitors who are not signed in see area and city only
  - signed-in users see the pickup address
  - phone numbers are shared only after acceptance
  - the pickup code is visible only to the receiver

## Project layout

```
src/
  config/        environment and database connection (embedded MongoDB fallback)
  constants.js   enums and labels
  models/        User, Listing, Reservation (with status history)
  services/      reservation lifecycle, listing status and expiry, visibility rules
  controllers/   HTTP handlers
  routes/        route table, auth and role guards, rate limiting
  validators.js  Zod request schemas
  seed/          demo data
test/            integration tests
```

## Demo accounts (password `spareplate123`)

| Role     | Organisation                    | Email                                |
| -------- | ------------------------------- | ------------------------------------ |
| Donor    | Saffron Courtyard Banquets      | `rohan@saffroncourtyard.example`     |
| Donor    | Shivneri Institute Main Canteen | `canteen@shivneri-institute.example` |
| Donor    | Daily Crumb Bakery              | `aisha@dailycrumb.example`           |
| Donor    | Lakeside Residency Hotel        | `fnb@lakesideresidency.example`      |
| Donor    | Harbour Line Caterers (Mumbai)  | `ops@harbourlinecaterers.example`    |
| Receiver | Roti Seva Foundation            | `meera@rotiseva.example`             |
| Receiver | Asha Children's Home            | `joseph@ashachildrenshome.example`   |
| Receiver | Hadapsar Community Kitchen      | `sunita@hadapsarkitchen.example`     |
| Receiver | Neha Kulkarni (volunteer)       | `neha.kulkarni@example.com`          |
| Receiver | Andheri Food Bank (Mumbai)      | `imran@andherifoodbank.example`      |
