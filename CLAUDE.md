# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## What this is

Tallyy (formerly Split Finance; the repos keep the old name) web client: a mobile-only personal finance app (multiple accounts in different currencies, transactions, AI-assigned categories, voice capture planned). It is a pure client for the NestJS backend in the sibling repo `split-finance-server`; this repo has no database or server logic of its own.

Stack: Next.js 16 (App Router, Turbopack, `cacheComponents`), React 19, TanStack Query 5, react-hook-form + zod 4, Tailwind CSS 4, shadcn/ui (`radix-nova` style, Radix primitives), `motion` for animation, `vaul` drawers, `sonner` toasts, `lucide-react` icons. Package manager is **pnpm**.

## Commands

```bash
pnpm dev      # next dev on port 3001 (the API server uses 3000)
pnpm build
pnpm lint     # eslint (eslint-config-next core-web-vitals + typescript)
npx tsc --noEmit
```

There is no test suite. Verify changes with `tsc` and `lint`, and by running the app against a local `split-finance-server`.

Env: copy `.env.example` to `.env.local`. `API_URL` (default `http://localhost:3000`) is the backend base URL.

Add shadcn components with `pnpm dlx shadcn add <name>`; they land in `src/components/ui`.

## Architecture

### Backend access goes through Next rewrites

`next.config.ts` proxies `/auth/*` → `${API_URL}/auth/*` (path kept 1:1) and `/api/*` → `${API_URL}/*` (the `/api` prefix is stripped). The browser only talks to the same origin, so the server's httpOnly refresh cookie (`Path=/auth`) is first-party. Always call the backend as `/api/...` or `/auth/...`, never `API_URL` directly. The one exception is the voice WebSocket (`src/lib/voice/voice-capture.ts`): rewrites don't carry WebSockets, so the browser connects straight to `NEXT_PUBLIC_SOCKET_URL` with the access token.

### Auth (`src/lib/api.ts`, `src/lib/auth.tsx`)

- The access token lives **only in memory** (a module variable in `api.ts`). The refresh token is the httpOnly cookie.
- `api<T>(path, { method, body, auth })` is the single fetch wrapper. On a 401 it refreshes once and retries. **Refresh is single-flight on purpose**: the server rotates refresh tokens and treats reuse as theft, so parallel refreshes would log the user out everywhere. Don't add other refresh paths.
- When a refresh fails, `onUnauthorized` listeners fire. `AuthProvider` clears the query cache and switches to `unauthenticated`.
- Signup asks for a currency (`GET /currency` is public) and the server creates the user's first account, "main", in it.
- On page load `AuthProvider` calls refresh, then `/auth/me`. Auth state is `loading | authenticated | unauthenticated`.
- Errors are `ApiError { status, messages[] }`, parsed from Nest's `{ message: string | string[] }`. Status 0 means a network failure. `errorMessage()` in `lib/form-errors.ts` turns any error into a form-level message. Forms map specific statuses to fields (e.g. a 409 → `form.setError("email" | "accountName")`) and everything else to `root`.

### Routing and guarding

- Route groups: `src/app/(auth)/{login,signup}` and `src/app/(app)/page.tsx` (home, the only signed-in screen).
- `src/app/install/page.tsx` is the public link for installing the PWA, outside both groups and unguarded. `lib/install.ts` works out what the browser can do: Android Chrome gets a button that opens the install popup, iOS gets Add to Home Screen steps, in-app browsers are sent to a real one. Chrome's `beforeinstallprompt` fires once, often before hydration, so an inline script in the root layout (`lib/install-script.ts`) keeps it.
- Guarding is **client-side** via `AuthGate` (`mode="user"` / `"guest"`) in each group's layout. Children always render, hidden and `inert` under a splash until access is settled, because Next needs every segment in the tree for instant navigation. Don't conditionally unmount children there.
- Providers (`src/components/providers.tsx`): ThemeProvider (next-themes, class strategy) → QueryClientProvider → `MotionConfig reducedMotion="user"` → AuthProvider, plus the Toaster. Query defaults: `staleTime` 30s, no retry on 4xx.

### Data layer (`src/lib/queries.ts`, `src/lib/types.ts`)

- Every server call is a hook in `queries.ts`, with keys in the `queryKeys` object. Queries are `enabled` only while signed in.
- `useAccounts` selects **active accounts only**. Transactions are paginated with `useInfiniteQuery` (skip/limit, 20 per page) per account.
- Mutations update the cache directly where the response is enough (rename patches the account), and invalidate otherwise (merge invalidates accounts and all transactions; creating, editing or deleting a transaction invalidates the accounts, for their monthly totals, that account's transactions, and categories, since one may be created on the fly).
- **There are no balances.** `GET /accounts` returns `spent` and `received` for the `from`..`to` period the client sends (in the user's timezone). `useAccounts` asks twice, for `thisMonth()` and for today (`dayRange()`), and puts the second in `account.today`. The account mutations answer without them.
- `types.ts` mirrors the server's response shapes. **Prisma Decimals arrive as strings** (`amount`, `spent`, `received`); convert with `Number()` when doing math. Account names are stored lowercase by the server, so display them with `titleCase()`.

### Home screen (`src/app/(app)/page.tsx`, `src/components/home/`)

The page owns all UI state: the selected carousel index, which drawer is open, and `focusId` (an account to scroll the carousel to after create, merge or deactivate). What the cards show (spent or received, today or this month) is the exception: `useCardView` in `lib/card-view.ts`, one choice for all cards, kept in localStorage and set from the account actions drawer. Each day in the transaction list has its net total; the oldest loaded day may continue on the next page, so that one comes from the server (`useDayTotals`). The carousel's last slide is a "New account" card, so `selected` can point past the end of `accounts`. Code handles `account` being `undefined` (e.g. the add-expense buttons open the new-account drawer instead). Feature UIs are bottom-sheet drawers: new account, account actions (rename, merge into another account with the same currency, which moves its transactions there, deactivate), manual expense, edit/delete transaction (tap a row; reuses `ExpenseForm`; merge entries have `category.isSystem` and stay read-only), and voice expense or income (`src/components/home/voice/`: speak, review the cards, then all are saved in one `POST /transactions/expenses`).

### Formatting and display helpers

- `lib/format.ts`: `formatMoney` / `moneyParts` (a space after word symbols like `Rs` or `AED`, none after `$` or `€`; uses a real minus sign `−`), `dayLabel` / `timeLabel`, `titleCase`.
- `components/home/category-icon.tsx`: category keys are free-form strings the AI invents (e.g. `FOOD_BILLS`), so icons are matched by regex on words, with `TagIcon` as the fallback.
- `components/ui/currency-flag.tsx`: `<CurrencyFlag code="PKR" />` renders the issuer's flag from `country-flag-icons/react/3x2` (supports PKR, USD, EUR, GBP, AED, SAR, INR, CAD, AUD; add new ones to its `FLAGS` map). It renders nothing for unknown codes and is `aria-hidden`. The currency picker (`components/currency-picker.tsx`, used by signup and the new-account drawer) shows flag + code + symbol. The account card badge shows **only the flag**, with the code kept as `sr-only` text; don't put visible text back beside it.

### Styling

- The app is mobile-only: the root layout constrains everything to a `max-w-[430px]` column. Use `pt-safe` / `pb-safe` for safe-area insets.
- Brand tokens live in `src/app/globals.css` (`lime`, `olive`, `hero`, `hero-foreground`, `hero-muted`, `surface`, `success`, `shell`), with light and dark values. Use them as Tailwind colors (`bg-lime`, `text-hero-foreground`).
- Custom utilities in `globals.css`: `bg-metal` (the metallic black hero background) and `band`, a banded gradient whose colour is set per element: `class="band [--band:var(--lime)]"`.
- Fonts: Inter Tight (`font-sans`) and Cookie (`font-hand`, used for secondary buttons, the add-expense button and sheet headings). Cookie has one weight, so it's thickened with `-webkit-text-stroke` instead of `font-bold`.
- Interactive elements commonly use `motion.button` with `whileTap` scale and spring transitions.
