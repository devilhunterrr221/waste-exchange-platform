# Spare Plate frontend

Web app for Spare Plate, built with React 19, Vite, Tailwind CSS 4, framer-motion, Leaflet (OpenStreetMap), React Router, TanStack Query and Lucide icons.

## Setup

Requires Node.js 22.9 or newer and the backend running (see `../backend`).

```bash
npm install
cp .env.example .env   # optional
npm run dev            # http://localhost:5173
```

## Scripts

| Command           | What it does                                        |
| ----------------- | --------------------------------------------------- |
| `npm run dev`     | Development server with hot reload                  |
| `npm run build`   | Production build into `dist/`                       |
| `npm run preview` | Serve the production build at http://localhost:4173 |

## Configuration (`.env`)

| Variable                | Default                 | Notes                                                                    |
| ----------------------- | ----------------------- | ------------------------------------------------------------------------ |
| `VITE_API_URL`          | `/api`                  | Where API calls go. `/api` uses the dev/preview proxy. A full URL calls the backend directly; its `CLIENT_ORIGIN` must then include this app. |
| `VITE_API_PROXY_TARGET` | `http://localhost:5000` | Backend address for the dev/preview proxy                                |

## Screens

| Route                        | Screen                                                                                   |
| ---------------------------- | ---------------------------------------------------------------------------------------- |
| `/`                          | Landing: live surplus ledger, real platform figures, how a rescue runs                  |
| `/console`                   | Split-pane console: Donor View or NGO Dispatch Hub (role switcher in the command bar)   |
| `/browse`                    | Full surplus feed with search, storage, urgency, diet, city and sort filters            |
| `/food/:id`                  | Batch detail: photo, facts, map; claim panel for NGOs, management for the owner         |
| `/listings`                  | My batches (donor) by status                                                             |
| `/requests`, `/requests/:id` | Claims history by status; claim detail with dispatch actions, photos and timeline       |
| `/account`                   | Organisation, views (roles), map location, password                                     |
| `/login`, `/register`        | Sign-in (with demo accounts); registration for one or both roles                         |

The slide-over drawers (List Surplus Food, Claim & assign, Add van / volunteer) open from anywhere through `DrawerContext`.

## Design system

- **Palette** (`src/index.css`, Tailwind `@theme`):
  - linen `#F8F7F4`, alabaster `#FFFFFF`, stone `#EFECE6` surfaces
  - deep forest moss `#1B3B2B` → `#28523C` gradient for primary CTAs and active navigation
  - terracotta `#C2410C` and burnt amber `#D97706` only for expiry pressure
  - leaf `#15803D` for verified and safe states
  - charcoal `#18181B` text
  - 1 px `#E2DDD5` borders
- **Type:** Plus Jakarta Sans for headings and UI; JetBrains Mono for batch IDs, countdowns, weights and timestamps (Google Fonts).
- **Icons:** `lucide-react` only. Map markers render Lucide icons into Leaflet `divIcon`s; there are no hand-written SVGs or emojis.
- **Motion** (framer-motion, 150–250 ms, reduced-motion aware):
  - feed rows enter and reorder
  - drawers slide in
  - status badges cross-fade
  - tab and role-pill indicators glide
  - table rows expand
- **Images:** verified Unsplash photos in fixed `aspect-square` / `aspect-[4/3]` crops with `object-cover`, requested at the displayed size.
- **Layout:** ledger rows and tables instead of card grids. On phones the panes stack, with a sticky dispatcher action bar.

## Project layout

```
src/
  api/          fetch client (VITE_API_URL) and React Query hooks (10 s live polling on operational screens)
  context/      auth, active view (role switcher), drawers, toasts
  hooks/        form state, shared clock for countdowns, debounced search, page titles
  lib/          constants (copy of the backend's), formatting, Unsplash sizing, options
  components/
    console/    surplus feed rows and filters, metrics strip, dispatch map, assignments and collections tables
    drawers/    list surplus, claim & assign, add courier, map location picker
    layout/     command bar, layout and route guards, error boundary
    requests/   claim actions, pickup code, timeline
    ui/         buttons, fields, badges, food tags, countdown, media, tabs / segmented, drawer, feedback
  pages/        one file per route (lazy loaded)
```
