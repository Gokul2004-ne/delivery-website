# Delivery Dashboard (React + Express + Distance Pricing + Razorpay Test Mode)

A clean, beginner-friendly delivery dashboard that geocodes store & customer addresses with OpenStreetMap Nominatim, calculates road distance with OSRM, computes delivery charges, and generates Razorpay Test Mode payment links.

## Project Structure

```text
delivery website/
├── backend/
│   ├── config/
│   │   └── pricingConfig.js    # Base fee, per-km rate, max distance, surge %
│   ├── data/                   # Auto-created JSON database (db.json)
│   ├── services/
│   │   └── distanceService.js  # Nominatim + OSRM (isolated for easy swap to Google Maps)
│   ├── .env.example            # Environment variable template
│   ├── db.js                   # JSON persistence + initial seed data (Gokul)
│   ├── package.json
│   └── server.js               # Express REST API + Razorpay Payment Links
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── ConfirmDeleteModal.jsx
│   │   │   ├── CustomerModal.jsx
│   │   │   ├── CustomerTable.jsx
│   │   │   ├── GenerateLinkModal.jsx
│   │   │   └── StoreAddressCard.jsx
│   │   ├── api.js              # Fetch wrappers for backend API
│   │   ├── App.jsx             # Main Delivery Dashboard
│   │   ├── index.css           # Tailwind CSS entry
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── vite.config.js          # Proxies /api -> http://localhost:5000
└── README.md
```

## Setup & Run Locally

### 1. Install dependencies

```bash
cd backend
npm install

cd ../frontend
npm install
```

> **Windows PowerShell note:** If `npm` is blocked by execution policy for `npm.ps1`, use `npm.cmd` (for example `npm.cmd install` and `npm.cmd run dev`) or run from Command Prompt (`cmd`).

### 2. Add Razorpay Test API Keys

1. Log in to your Razorpay Dashboard and switch to **Test Mode**.
2. Go to **Account & Settings → API Keys** and generate a Test Key ID and Key Secret.
3. Copy `backend/.env.example` to `backend/.env` and fill in your keys:

```env
PORT=5000
FRONTEND_URL=http://localhost:5173
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxxxx
NOMINATIM_USER_AGENT=DeliveryDashboardApp/1.0 (your-email@example.com)
```

### 3. Run the Backend & Frontend

Open two terminals:

**Terminal 1 (Backend on port 5000):**
```bash
cd backend
npm run dev
```

**Terminal 2 (Frontend on port 5173):**
```bash
cd frontend
npm run dev
```

Open **http://localhost:5173** in your browser.

## How to Change the Delivery Pricing Config

Edit `backend/config/pricingConfig.js`:

```js
const PRICING_CONFIG = {
  baseFee: 30,        // ₹30 covers the first 2 km
  baseDistanceKm: 2,  // Distance included in baseFee
  perKmRate: 10,      // ₹10/km after baseDistanceKm
  minCharge: 30,      // Minimum charge in INR
  maxDistanceKm: 25,  // Beyond this, shows "Out of delivery range"
  surgePercent: 20    // Surge / peak hour toggle adds +20%
};
```

Restart the backend after editing `pricingConfig.js`.

## Swapping to Google Maps Distance Matrix API Later

All geocoding and road-distance calls live in `backend/services/distanceService.js` (`geocodeAddress` and `getRoadDistanceKm`). Replace those two functions with a Google Maps call while keeping their return shapes (`{ lat, lng, displayName }` and `distanceKm`).

## API Endpoints

- `GET /api/store` — Get saved store address, surge state, and pricing config (persisted across restarts)
- `PUT /api/store` — Save/update store address (geocoded) or toggle surge mode
- `GET /api/customers` — List customers with distance and delivery charge
- `POST /api/customers` — Add customer, geocode address, calculate distance
- `PUT /api/customers/:id` — Edit customer, re-geocode, recalculate distance
- `DELETE /api/customers/:id` — Delete customer
- `GET /api/customers/:id/delivery-fee` — Return fare breakdown (`distanceKm`, `baseFee`, `extraDistanceCharge`, `total`)
- `POST /api/customers/:id/generate-link` — Body `{ productAmount }`. Recalculates delivery charge on the backend and creates a Razorpay Test Mode payment link for `productAmount + deliveryCharge` with `notes` (`product_amount`, `delivery_charge`, `distance_km`)
- `POST /api/customers/:id/submit` — Mark the customer record as `Submitted`
- `GET /api/config` — Public Razorpay Key ID only (fallback for frontend checkout)
- `POST /api/create-order` — Create a Razorpay Standard Checkout order (`amount >= 100` paise)
- `POST /api/verify-payment` — Verify Razorpay HMAC-SHA256 payment signature

## Deploy on Hostinger (Web App Hosting)

1. Push your latest code to GitHub (`https://github.com/Gokul2004-ne/delivery-website.git`).
2. In **Hostinger hPanel** → **Websites** → **Add Website** → **Web App** → **Import Git repository** and connect your GitHub repo (`main` branch).
3. Use these settings:
   - **Node version**: `20.x` (or `18.x` / `22.x`)
   - **Build command**: `npm run build`
   - **Start command**: `npm start`
4. Add these **Environment Variables** in hPanel:
   - `RAZORPAY_KEY_ID` (`rzp_test_...` or `rzp_live_...`)
   - `RAZORPAY_KEY_SECRET`
   - `VITE_RAZORPAY_KEY_ID` (same public key ID as `RAZORPAY_KEY_ID`)
   - `NOMINATIM_USER_AGENT` (e.g. `DeliveryDashboardApp/1.0 (your-email@example.com)`)
5. Click **Deploy**. Express serves both the built React frontend (`frontend/dist`) and `/api/*` from the same domain.
