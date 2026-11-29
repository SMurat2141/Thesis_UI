# SIMS UI

SIMS is the frontend of my Smart Inventory Management System thesis project. It uses React 19, TypeScript, and Vite.

I used IntelliJ IDEA for the UI and JetBrains Rider for the C# API. The API is in the neighbouring `SIMS_API` folder.

## Local setup

Run these commands from the UI folder:

```powershell
npm install
npm run dev
```

Dependencies are installed locally in the project. No global packages are required.

The development address is `http://127.0.0.1:5173`. To install the exact dependency versions recorded in `package-lock.json`, use `npm ci` instead of `npm install`.

## Demo mode

The application starts in **demo mode** by default. You can select Staff or Manager and sign in without a password.

The demo contains synthetic data: 18 products, six shelves, 26 complete weeks of demand history, stock movements, purchase orders, and a four-week forecast. A banner identifies the demo workspace.

Changes are saved in localStorage, and the selected role is stored in sessionStorage. **Reset demo** restores the initial dataset.

If an older saved workspace becomes incompatible after an update, remove the `sims.demo.workspace.v1` entry from localStorage using browser developer tools.

Demo mode allows the interface and workflows to be explored without running the backend. It does not provide real authentication or server-side access control.

## Connecting to the API

Copy `.env.example` to `.env.local` and set:

```dotenv
VITE_DATA_MODE=api
SIMS_API_TARGET=http://localhost:5080
```

Start the API, then restart Vite. Environment-variable changes require a Vite restart.

The development accounts are:

- `manager@sims.local`
- `staff@sims.local`

Use the seed password configured during the API setup.

The browser sends requests to `/api`, and Vite forwards them to the backend. The request helper in `src/data.ts` handles session cookies and CSRF tokens. API errors are displayed in the interface; the application does not switch to demo mode when a request fails.

The API enforces role permissions independently of the interface.

For production, the UI and API need to share an HTTPS origin, with `/api` routed to ASP.NET Core. Production deployment is not configured. `vite preview` serves the built UI but does not provide the development API proxy.

## Main pages

- **Dashboard:** stock alerts, inventory metrics, recorded demand, stock health, and pending orders. Managers can also view the forecast overlay.
- **Inventory:** product search, category and stock-status filters, sorting, product details, CSV export, shelf occupancy, and stock movement access for Staff.
- **Products:** product creation, editing, archiving, shelf assignments, and CSV export.
- **Stock movements:** the latest 200 movements. Staff can record stock in and stock out, with validation against the available balance.
- **Stock alerts:** active shortages and suggested replenishment quantities. Staff can accept a suggestion or submit a manual order for Manager review.
- **Purchase orders:** order search and status filtering. Managers can approve or reject pending requests, and completed reviews show the reviewer information.
- **Forecast reports:** Manager-only access to stored reports, product filtering, four-week forecasts, method selection, MAE values, and CSV export.

## Inventory rules

Shelf capacity represents the number of product slots, rather than the number of physical units.

Approving a purchase order does not increase stock. Staff must record a separate stock-in movement when the goods arrive.

Archiving a product preserves its history and reserves its SKU.

The currency selector changes the displayed currency label only. It does not convert prices. USD is the default for the synthetic dataset; PLN and EUR are also available.

All demonstration data is synthetic and is identified as such in the thesis.

## Assets and interface

The project includes 36 SVG icons in `public/icons` and two logo assets in `public/brand`.

I adjusted the icon outline colour from `#101426` to `#B4BDCF` so the icons remain visible against the dark background. The blue accents and logos are unchanged, and the original asset ZIP files have been preserved.

The interface uses system fonts and SVG charts. It does not load external font, icon, or chart libraries.

The layout supports desktop, tablet, and mobile widths. It includes a collapsible sidebar and native dialogs that support keyboard interaction.

## Checks

After installing the dependencies, run:

```powershell
npm run typecheck
npm run build
npm test
```

The tests can also run directly on Node 24 without installing npm packages:

```powershell
node --experimental-strip-types --test tests/domain.test.ts
```

The seven tests cover stock limits, status thresholds, forecasting calculations, rolling validation errors, UTC week boundaries, CSV formula escaping, and demo role/order/inventory workflows.

All seven tests passed during local verification. TypeScript checking and the Vite production build also passed.

I also tested login and the dashboard with the running API, recorded stock movements, approved and rejected orders using the Manager account, and checked that replenished products disappeared from active stock alerts.

Automated browser regression tests and a complete integration test suite against the real API are not included.
