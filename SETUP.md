# Setup — Running on Another Laptop

The code lives in the Git repo, so nothing needs to be copied off anyone's machine.
`node_modules` and `.env` are intentionally NOT in the repo — each laptop creates them.

## 0. Install once
- **Node.js LTS** — check: `node -v`
- **Git** — check: `git --version`
- (Real Stripe only) **Stripe CLI** — `winget install stripe.stripe-cli`

## 1. Get the code
```powershell
cd $env:USERPROFILE\Downloads
git clone https://github.com/vigneshwaran-s-007/prodapt-hackathon-Team21.git
cd prodapt-hackathon-Team21
git checkout person4-payments-theatres
```
> If the repo is **private**, the friend needs to be added as a collaborator on GitHub
> first, or the clone will fail with an auth error.

## 2A. Run in MOCK mode (zero keys, offline — easiest)
Defaults are already mock payments + static theatres, so no `.env` is even required.

**Terminal A — backend**
```powershell
cd backend
npm install
npm start          # http://localhost:4000
```
**Terminal B — frontend**
```powershell
cd frontend
npm install
npm run dev        # http://localhost:5173
```
Open http://localhost:5173 → pick a theatre → checkout → **"Pay (mock)"** → ticket.

## 2B. Run in REAL Stripe test mode
Do everything in 2A, but first create `.env` files with test keys
(Stripe Dashboard → Developers → API keys, **test mode**):

`backend/.env`
```
PAYMENT_PROVIDER=stripe
STRIPE_SECRET_KEY=sk_test_xxxxxxxx
```
`frontend/.env`
```
VITE_PAYMENT_MODE=stripe
VITE_STRIPE_PK=pk_test_xxxxxxxx
```
Then `npm install && npm start` (backend) and `npm install && npm run dev` (frontend).
Pay with test card **4242 4242 4242 4242**, any future expiry, any CVC, any ZIP.

> **No Stripe CLI / `stripe listen` / webhook secret needed.** Confirmation is
> client-driven: the frontend confirms the card, then the backend verifies the
> PaymentIntent by id (`getPaymentRef`). There is no webhook endpoint in this slice,
> and `/api/payments/confirm` expects JSON `{bookingId, provider_ref}`, not a Stripe event.

## Troubleshooting
- **Port already in use** — free ports 4000 (backend) and 5173 (frontend), or change
  `PORT` / Vite's port.
- **Google Maps** — without `VITE_GOOGLE_MAPS_API_KEY` the map degrades to a clickable
  list; that's expected and fine for a demo.
- **MySQL** — not needed. Only if you set `THEATRES_SOURCE=db` (then also `MYSQL_*`;
  on the original dev machine MySQL was on port **3307**). Default `static` needs nothing.
- **`git checkout` fails** — run `git fetch origin` first, then
  `git checkout person4-payments-theatres`.
