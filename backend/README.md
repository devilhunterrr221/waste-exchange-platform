# Spare Plate backend

REST API for Spare Plate, built with Node.js, Express 5, MongoDB (Mongoose) and Zod validation.

## Setup

Requires Node.js 22.9 or newer.

```bash
npm install
cp .env.example .env   # optional in development
npm run dev            # http://localhost:5000
```

Without `MONGO_URI` the API starts an embedded MongoDB, storing data in `.data/` (the binary downloads once on first run). An empty database is filled with demo data on start.

## Scripts

| Command        | What it does                                                            |
| -------------- | ----------------------------------------------------------------------- |
| `npm run dev`  | Start the API and restart on file changes                               |
| `npm start`    | Start the API                                                           |
| `npm test`     | Integration tests (node:test + supertest, throwaway in-memory MongoDB)  |
| `npm run seed` | Wipe the database and load demo data (stop the API first)               |

## Configuration (`.env`)

| Variable         | Default                 | Notes                                                           |
| ---------------- | ----------------------- | --------------------------------------------------------------- |
| `MONGO_URI`      | embedded MongoDB        | Required when `NODE_ENV=production`                             |
| `JWT_SECRET`     | dev-only value          | Required when `NODE_ENV=production`                             |
| `PORT`           | `5000`                  |                                                                 |
| `CLIENT_ORIGIN`  | `http://localhost:5173` | Comma-separated frontend origins allowed to call the API (CORS) |
| `SEED_DEMO_DATA` | `true`                  | `false` keeps an empty database empty                           |

## Using MongoDB Atlas

1. **Database user:** in Atlas, create one under Security → Database Access with the role "Read and write to any database".
2. **Network access:** allow your IP under Security → Network Access. If your IP changes, add the new one; otherwise connections time out.
3. **Connection string:** copy it from Cluster → Connect → Drivers → Node.js, and put it in `.env` with the database name added after `.mongodb.net/`:
   ```
   MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/spareplate?retryWrites=true&w=majority
   ```
   URL-encode special characters in the password (`@` → `%40`).
4. **Load demo data** (optional): stop the API and run `npm run seed`. On start the log shows `[db] connected to MongoDB Atlas at … database "spareplate"`.

`npm test` never uses `MONGO_URI`. It always runs against a throwaway in-memory database, because tests wipe collections. To switch back to the embedded database, remove the `MONGO_URI` line.

## Data model

| Collection     | Holds                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------- |
| `users`        | Organisations; `roles` holds `donor`, `receiver` (NGO) or both; map `location`; venue `avatarUrl`             |
| `listings`     | Food batches: `batchNo` (#SP-3401…), `weightKg` / `remainingKg`, storage, diet, expiry, pickup window and pin, Unsplash `imageUrl` |
| `reservations` | Claims: weight, pickup ETA, status, pickup code, assigned `courier`, `tempLogs`, verification `photos`, status/dispatch `history` |
| `couriers`     | An NGO's vans, two-wheelers and volunteer cars: capacity (kg), base, on duty, `activeReservation`              |
| `counters`     | Batch number sequence                                                                                         |

## API

All routes are under `/api`. Errors come back as `{ message, fields? }`. Accounts with both roles pass `?as=donor|receiver` to pick a view.

| Method | Path                         | Who            | Purpose                                                            |
| ------ | ---------------------------- | -------------- | ------------------------------------------------------------------ |
| GET    | `/health`, `/stats`          | anyone         | Liveness; public platform figures                                  |
| POST   | `/auth/register`, `/auth/login`, `/auth/logout` | anyone | Accounts and sessions (httpOnly cookie)             |
| GET/PUT | `/auth/me`                  | signed in      | Current user (`null` for guests); update profile, roles, location  |
| POST   | `/auth/password`             | signed in      | Change password                                                    |
| GET    | `/listings`                  | anyone         | Surplus feed: `q` (also `#SP-id`), `city`, `group`, `urgent`, `diet`, `category`, `sort` |
| GET    | `/listings/mine`             | donor          | Own batches with claim counts                                      |
| GET    | `/listings/:id`              | anyone         | Batch detail; more for signed-in users and the owner               |
| POST/PUT | `/listings`, `/listings/:id` | donor        | Create / edit a batch                                              |
| POST   | `/listings/:id/withdraw`     | donor (owner)  | Withdraw and close open claims                                     |
| POST   | `/listings/:id/reservations` | NGO            | Claim, optionally with `courierId`                                 |
| GET    | `/reservations`, `/reservations/:id` | signed in | Claims by `status` and `as`; claim detail with history         |
| POST   | `/reservations/:id/accept` · `decline` · `collect` | donor | Accept (optionally less kg), decline, confirm handover with `code` |
| POST   | `/reservations/:id/assign` · `temperature` · `deliver` | NGO | Assign / reassign courier, log °C, mark delivered          |
| POST   | `/reservations/:id/cancel`   | donor / NGO    | Cancel (an NGO before pickup; a donor for a no-show)               |
| GET/POST/PATCH | `/fleet`, `/fleet/:id` | NGO          | List fleet with tasks, ETAs and routes; add courier; on / off duty |
| GET    | `/dashboard`                 | signed in      | Console data for the view: metrics, map layers, fleet or collections |

## Rules

- **Statuses:**
  - batch: `open` → `reserved` → `completed`, or `expired` / `withdrawn`, always recalculated from weight, expiry and claims
  - claim: `pending` → `accepted` → `collected` → `delivered`, or `declined` / `cancelled` / `expired`
- **Weights:** stock is reserved with conditional atomic updates rounded to 0.1 kg, so concurrent acceptances can't over-claim. Once a batch is fully claimed, the remaining pending claims are declined.
- **Couriers:**
  - booked atomically, one collection at a time
  - must belong to the NGO, be on duty, and have capacity for the weight
  - freed on decline, cancel, withdraw, expiry and delivery
- **Temperature:** readings are verified against the storage type (hot ≥ 60 °C, chilled ≤ 5 °C, frozen ≤ −18 °C; ambient is recorded only).
- **ETAs:** straight-line distance × 1.35 at an average of 22 km/h in city traffic.
- **Meals:** one meal per 400 g rescued.
- **Privacy:**
  - visitors see area and city only
  - signed-in users see the address and pin
  - phone numbers (donor, NGO, courier) are shared after acceptance
  - the pickup code is visible only to the NGO
- **Photos:** curated, verified Unsplash photos (`src/services/images.js`), picked per category.

## Demo accounts (password `spareplate123`)

Donors: `rohan@saffroncourtyard.example`, `canteen@shivneri-institute.example`, `aisha@dailycrumb.example`, `fnb@lakesideresidency.example`, `ops@harbourlinecaterers.example` (Mumbai).
NGOs: `meera@rotiseva.example`, `joseph@ashachildrenshome.example`, `sunita@hadapsarkitchen.example`, `neha.kulkarni@example.com`, `imran@andherifoodbank.example` (Mumbai).
Both roles: `dispatch@annapurnahub.example`.
