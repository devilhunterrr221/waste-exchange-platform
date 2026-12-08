# Spare Plate: surplus food rescue

Spare Plate connects food providers (restaurants, hotels, college canteens, caterers, event organizers, bakeries) with NGO dispatch hubs. Kitchens list surplus batches; NGOs claim them, assign a van or volunteer, verify the handover with a pickup code and a food-safety temperature reading, and deliver the food to their drop-off centre.

The project is two standalone applications that talk over HTTP:

```
waste exchange platform/
├── backend/    REST API: Node.js, Express 5, MongoDB (Mongoose)            → backend/README.md
├── frontend/   Web app: React 19, Vite, Tailwind CSS, framer-motion, Leaflet → frontend/README.md
└── proof/      Test evidence: screenshots of every feature and saved test reports
```

Each folder has its own `package.json`, dependencies, `.env.example` and README. No code is shared between them.

## Run it locally

Requires Node.js 22.9 or newer. MongoDB is optional: without `MONGO_URI` the backend starts an embedded MongoDB automatically.

```bash
# Terminal 1: backend, http://localhost:5000
cd backend
npm install
npm run dev

# Terminal 2: frontend, http://localhost:5173
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The sign-in page has one-click demo accounts (password `spareplate123`):

| View                     | Organisation               | Email                            |
| ------------------------ | -------------------------- | -------------------------------- |
| Donor View               | Saffron Courtyard Banquets | `rohan@saffroncourtyard.example` |
| NGO Dispatch Hub         | Roti Seva Foundation       | `meera@rotiseva.example`         |
| Both (role switcher)     | Annapurna Food Rescue Hub  | `dispatch@annapurnahub.example`  |

To reset the demo data, stop the backend and run `npm run seed` in `backend/`. Times are generated relative to when you seed.

## The console

The main screen is a split-pane operations console:

- **Top command bar:**
  - Spare Plate brand mark and the role-switcher pill (Donor View / NGO Dispatch Hub)
  - live hub status, navigation, and **+ List Surplus Food**
- **Left pane, Urgent Surplus Feed (35%):**
  - compact ledger rows with an urgency colour bar, batch ID (`#SP-3412`), Unsplash photo, storage and diet tags, and a live countdown
  - one-click **Claim / Assign**
  - search, storage filter (All, Hot/Prepared, Cold/Dairy, Bakery, Produce) and an "Expiring < 2 hrs" toggle
- **Right pane (65%):**
  - inline metrics: Active Pickups, En Route Volume (kg), Expiring Soon, Meals Rescued Today
  - Leaflet / OpenStreetMap dispatch map with pickup pins, NGO drop-off centres and courier routes, each clickable
  - **Driver & Collection Assignments** table: courier, current task, ETA, payload, temperature log badge. Rows expand into a drawer with photo verification, pickup code, temperature logging, delivery and reassignment.
- **Donor View:**
  - the feed shows the kitchen's own batches
  - the table becomes **Collections & NGO Claims**, with accept / decline / confirm-handover
- **Mobile:** the panes stack, with a sticky bottom action bar (Feed, Map, Fleet, and "Claim most urgent" or "List surplus").

## How a rescue runs

1. **List:** the kitchen lists a batch: title, category, weight in kg (≈ meals at 400 g each), diet, storage (Hot Cambro, Ambient, Refrigerated, Frozen), expiry window and a map pin.
2. **Claim:** an NGO claims part or all of it and assigns an available van or volunteer with enough capacity.
3. **Accept:** the donor accepts in full or in part, or declines with a reason. Accepting issues a 4-digit pickup code to the NGO and shares phone numbers.
4. **Pick up:**
   - the courier logs the food temperature: hot ≥ 60 °C, chilled ≤ 5 °C, frozen ≤ −18 °C, flagged *Verified* or *Out of range*
   - the donor confirms the handover with the code, and pickup photos are attached
5. **Deliver:** the NGO marks the food delivered at its drop-off centre. The courier is freed and the meals count towards today's total.

## Proof of testing (`proof/`)

```
proof/
├── screenshots/
│   ├── 01-public/          landing, surplus feed and filters, batch detail, registration, sign-in, 404
│   ├── 02-donor/           donor console, list-surplus drawer, accept / decline, code handover, edit, withdraw, list again
│   ├── 03-ngo-dispatch/    NGO console, map popup, claim & assign drawer, fleet drawer, temperature log, photos, delivery
│   ├── 04-role-switcher/   one account switching between NGO Dispatch Hub and Donor View
│   └── 05-mobile/          stacked panes, sticky action bar, drawers and menu at phone width
└── test-reports/
    ├── e2e-browser-tests.txt   58 end-to-end checks in a real browser, each naming its screenshot
    ├── backend-api-tests.txt   16 API integration tests
    └── frontend-build.txt      production build output
```
