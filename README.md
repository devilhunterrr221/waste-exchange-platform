# Spareplate: surplus food exchange

Spareplate connects food providers (restaurants, hotels, college canteens, caterers, event organizers, bakeries) with NGOs, shelters, community kitchens and volunteers, so surplus food is collected before it spoils.

The project is split into two standalone applications that talk over HTTP:

```
waste exchange platform/
├── backend/    REST API: Node.js, Express 5, MongoDB (Mongoose)   → see backend/README.md
├── frontend/   Web app: React 19, Vite, React Query               → see frontend/README.md
└── proof/      Test evidence: screenshots of every feature and saved test reports
```

Each folder has its own `package.json`, dependencies, `.env.example` and README, and is installed and run on its own. No code is shared between them.

## Run it locally

Requires Node.js 22.9 or newer. MongoDB is optional: without `MONGO_URI` the backend starts an embedded database automatically.

**Terminal 1: backend** (http://localhost:5000)

```bash
cd backend
npm install
npm run dev
```

**Terminal 2: frontend** (http://localhost:5173)

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The sign-in page has one-click demo accounts.

### Demo accounts (password `spareplate123`)

| Role     | Organisation               | Email                              |
| -------- | -------------------------- | ---------------------------------- |
| Donor    | Saffron Courtyard Banquets | `rohan@saffroncourtyard.example`   |
| Donor    | Daily Crumb Bakery         | `aisha@dailycrumb.example`         |
| Receiver | Roti Seva Foundation       | `meera@rotiseva.example`           |
| Receiver | Asha Children's Home       | `joseph@ashachildrenshome.example` |

More accounts are listed in `backend/README.md`. To reset the demo data, stop the backend and run `npm run seed` in `backend/`.

## How the two halves connect

- In development the frontend calls `/api`, and the Vite dev server forwards those calls to the backend (`VITE_API_PROXY_TARGET`, default `http://localhost:5000`).
- To call the backend directly instead, set `VITE_API_URL` in the frontend and add the frontend's address to `CLIENT_ORIGIN` in the backend. CORS with credentials is already configured.
- Login uses an httpOnly session cookie.

## Features

- **Accounts:** registration for food donors and receivers, with organisation types per role.
- **Listing surplus food:**
  - quantity and unit, veg/non-veg marks and allergens
  - storage, best-before time and a pickup window
  - pickup address and instructions
  - "List again" copies a past listing with fresh pickup times
- **Browsing:**
  - sorted by when pickup closes, with live countdowns
  - city, food-type, category and time filters, plus search
- **Requests:**
  - receivers request a quantity and choose a pickup time
  - donors accept fully or partly, or decline with a reason
  - accepting reserves the stock and gives the receiver a 4-digit pickup code
- **Pickup:**
  - phone numbers are shared after acceptance, with Google Maps directions
  - the donor confirms the handover with the receiver's code
  - either side can cancel (a donor can mark a no-show)
- **Tracking:** a status timeline for every request, and the whole history by status.
- **Overviews:** each role sees what needs action, upcoming pickups, recent activity and food shared this month.

## Proof of testing (`proof/`)

```
proof/
├── screenshots/
│   ├── 01-public/     landing, browse and filters, listing detail, registration, sign-in, 404
│   ├── 02-donor/      overview, listings, create/edit, accept/decline, pickup code handover, withdraw, list again
│   ├── 03-receiver/   overview, request, pickup code, timeline, directions, cancel, history
│   └── 04-mobile/     key screens at phone width (390 px)
└── test-reports/
    ├── e2e-browser-tests.txt   55 end-to-end checks in a real browser, each linked to its screenshot
    ├── backend-api-tests.txt   14 API integration tests
    └── frontend-build.txt      production build output
```

Screenshot file names are numbered in the order the flow was tested. In the browser report, every check notes which screenshot proves it. Every screenshot was also checked for horizontal overflow.
