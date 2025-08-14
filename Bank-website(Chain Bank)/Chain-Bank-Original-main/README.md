# ChainBank – Decentralized Banking Web App

A modern banking web application that combines traditional banking flows with blockchain-powered features. Built with React + Vite + TypeScript, Tailwind CSS, Supabase, and Ethers.

## ✨ Features

- Authentication (Supabase Auth)
- Profile management with automatic profile creation
- Guided onboarding
  - Generates account number, public key, wallet address
  - Securely stores a one-way hash of the private key (private key shown once)
- Wallet overview
- Transfers with 20‑minute buffer window
  - Pending → receiver can Accept/Reject within 20 minutes
  - Automatic expiration after 20 minutes
  - INR and BTC transfers (simple INR→BTC conversion shown in UI)
  - Downloadable printable transaction receipt
- Balance tracking (INR, BTC)
- Transaction history and pending queue
- Settings page with onboarding status and test balance helper
- Decentralized KYC placeholder screen

## 🧰 Tech Stack

- React 18 + Vite + TypeScript
- Tailwind CSS
- Supabase (Auth, Postgres, RLS)
- Ethers (keypair, hashing)

## 📦 Project Structure

```
BankWebsite/project/
├─ src/
│  ├─ components/
│  │  ├─ SettingsPage.tsx
│  │  ├─ TransferPage.tsx
│  │  ├─ WalletPage.tsx
│  │  ├─ LendingPage.tsx
│  │  ├─ DecentralizedKYC.tsx
│  │  ├─ OnboardingModal.tsx
│  │  └─ RegisterModal.tsx, SignInModal.tsx, Navbar.tsx
│  ├─ contexts/
│  │  └─ AuthContext.tsx
│  ├─ lib/
│  │  ├─ supabase.ts
│  │  ├─ onboarding.ts
│  │  ├─ transactions.ts
│  │  └─ crypto.ts
│  ├─ App.tsx, main.tsx, index.css
│  └─ vite-env.d.ts
├─ supabase/
│  └─ migrations/
│     ├─ 20250407074233_steep_villa.sql
│     ├─ 20250407080000_add_onboarding_columns.sql
│     ├─ 20250108000001_fix_profiles_table.sql
│     └─ 20250108000002_create_transactions_table.sql
├─ index.html
├─ package.json
└─ TRANSFER_SYSTEM_README.md
```

## ⚙️ Prerequisites

- Node.js 18+
- A Supabase project (URL + anon key)

## 🔐 Environment Variables

Create a `.env` file at `BankWebsite/project/.env` with:

```
VITE_SUPABASE_URL=YOUR_SUPABASE_URL
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

## 🛠️ Install & Run

```bash
# From project root
cd BankWebsite/project
npm install
npm run dev
```

- Dev server: typically `http://localhost:5173`

## 🗃️ Database Setup (Supabase)

You can apply migrations directly in the Supabase SQL Editor.

1) Fix/extend `profiles` structure and policies: open the contents of
`supabase/migrations/20250108000001_fix_profiles_table.sql` and run it in the SQL Editor.

2) Create `transactions` table, functions, and RLS: open the contents of
`supabase/migrations/20250108000002_create_transactions_table.sql` and run it in the SQL Editor.

3) Optional onboarding columns migration (if not yet applied):
`supabase/migrations/20250407080000_add_onboarding_columns.sql`

Notes:
- RLS policies are created to allow users to read/update only their own records.
- A trigger automatically creates a `profiles` row on new user signup.
- `profiles` includes `balance_inr` and `balance_btc` with defaults.

## 🚀 Usage Guide

### Sign In / Register
- Use the header buttons to register or sign in.

### Complete Onboarding
- Go to `Settings`
- Click “Complete Setup”
- The app will generate and show: account number, public key, wallet address, and a one‑time private key (save it securely)

### Add Test Balance (for demo/testing)
- In `Settings`, use the Testing section “Add Test Balance”
- Adds ₹10,000 INR and 0.001 BTC to your account

### Send Money
- Go to `Transfer`
- Enter receiver account number, amount, currency (INR or BTC), optional notes
- Submit → transaction is created as `pending` and expires in 20 minutes
- A receipt can be downloaded/printed

### Receive Money
- Go to `Transfer` → `Pending` tab
- Accept or Reject within the 20‑minute window
- On Accept: balances move; transaction becomes `completed`
- On Reject: transaction becomes `rejected`
- On timeout: transaction becomes `expired`

### Check Balances & History
- Balances are shown at the top of `Transfer`
- Hide/show toggle available
- `History` tab lists all transactions with downloadable receipts

## 🔍 Troubleshooting

- React Router v7 future warnings
  - The app opts into future flags in `App.tsx`: `v7_startTransition` and `v7_relativeSplatPath`.
- Supabase 400/406 errors
  - Ensure migrations were run in order and completed successfully
  - Confirm RLS policies allow SELECT/UPDATE for authenticated users on their own rows
  - Verify your `.env` contains correct Supabase URL and anon key
- Onboarding “Failed to save onboarding data”
  - Ensure `profiles` has columns: `account_number`, `public_key`, `wallet_address`, `private_key_hash`, `onboarding_completed`, `onboarding_completed_at`
  - Re-run `20250108000001_fix_profiles_table.sql` if needed
- Transactions not moving balances
  - Ensure `transactions` functions and RLS exist from `20250108000002_create_transactions_table.sql`
  - Receiver must Accept before expiry

## 📜 Scripts

- `npm run dev` – start dev server
- `npm run build` – production build
- `npm run preview` – preview production build locally

## 🔐 Security Notes

- Private key is only displayed once; a hash is stored (no private key storage)
- RLS ensures users can only read/update their own data
- Transaction acceptance occurs via secure Postgres functions

## ❓FAQ

- Where are my Supabase settings?
  - `src/lib/supabase.ts` reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from `.env`.
- Can I change the 20‑minute buffer?
  - Yes, adjust the expiry calculation in `src/lib/transactions.ts` and any related SQL logic.
- How are BTC rates handled?
  - A simple mock rate is used in `transactions.ts`. Integrate a real API for production.

## 📄 License

This project is provided as‑is for learning and demonstration purposes. Add your preferred license if distributing.
