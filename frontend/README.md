# Spareplate frontend

Web app for Spareplate, built with React 19, Vite, React Router and TanStack Query, styled with plain CSS design tokens.

## Setup

Requires Node.js 22.9 or newer, and the backend running (see `../backend`).

```bash
npm install
cp .env.example .env   # optional
npm run dev            # http://localhost:5173
```

## Scripts

| Command           | What it does                                       |
| ----------------- | -------------------------------------------------- |
| `npm run dev`     | Development server with hot reload                 |
| `npm run build`   | Production build into `dist/`                      |
| `npm run preview` | Serve the production build at http://localhost:4173 |

## Configuration (`.env`)

| Variable                | Default                 | Notes                                                                           |
| ----------------------- | ----------------------- | ------------------------------------------------------------------------------- |
| `VITE_API_URL`          | `/api`                  | Where API calls go. `/api` uses the dev/preview proxy. A full URL calls the backend directly; that backend's `CLIENT_ORIGIN` must then include this app's origin. |
| `VITE_API_PROXY_TARGET` | `http://localhost:5000` | Backend address used by the dev/preview proxy                                   |

## Screens

| Route                             | Who       | Screen                                                        |
| --------------------------------- | --------- | ------------------------------------------------------------- |
| `/`                               | visitors  | Landing page with live listings and platform figures          |
| `/browse`                         | anyone    | Available food with filters, search and countdowns            |
| `/food/:id`                       | anyone    | Listing detail; request form for receivers, management for the owner |
| `/login`, `/register`             | visitors  | Sign in (with demo accounts) and registration by role         |
| `/overview`                       | signed in | Donor: requests to answer, pickups, live listings. Receiver: pickups with codes, requests, food nearby |
| `/listings`                       | donors    | My listings by status                                         |
| `/listings/new`, `/listings/:id/edit` | donors | Create, edit or "list again" (`?from=<id>`)                  |
| `/requests`, `/requests/:id`      | signed in | Requests by status; detail with timeline and actions          |
| `/account`                        | signed in | Profile and password                                          |

## Design system

- **Type:** Fraunces for headings, IBM Plex Sans for the interface. Both are bundled locally, with no external font requests.
- **Colours** (`src/styles/tokens.css`):
  - warm paper background and deep leaf green as the brand colour
  - terracotta reserved for time pressure (pickup closing soon)
  - status colours used consistently: amber = waiting, blue = scheduled, green = done
- **Domain marks:** veg/non-veg marks as printed on Indian food packaging, and category icons from a single icon set (Lucide).
- **Layout:**
  - lists, tables and timelines instead of cards everywhere
  - inline confirmations instead of pop-ups
  - every list has loading, empty and error states
- **Responsive:** listing rows adapt with container queries, tables turn into labelled rows on phones, and navigation collapses into a menu.

## Project layout

```
src/
  api/           fetch client (VITE_API_URL) and React Query hooks
  context/       auth session and toasts
  hooks/         form state, shared clock for countdowns, page titles
  lib/           constants, formatting, options
  components/
    layout/      header, layout, route guards, error boundary
    ui/          buttons, fields, badges, food marks, tabs, feedback states
    listings/    browse row
    requests/    request item, inline actions, pickup code, timeline
    overview/    summary strip, activity feed
  pages/         one file per route (lazy loaded)
  styles/        tokens, base, components, pages
```
