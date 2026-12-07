# Project: Tamkhuwa Traders - Customer Thank-You App

## Goal
A mobile app for an electrical shop owner. The owner logs in, enters a customer's name and mobile number after a sale, and the customer receives a WhatsApp thank-you message from the shop. Build this end to end: mobile app, backend API, database, Docker setup, tests and docs.

## Tech stack (use exactly this)
- Mobile: React Native + Expo (managed workflow), TypeScript (strict), Redux Toolkit, React Navigation, expo-secure-store for the token, axios.
- Backend: Python 3.11+, FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2.0, Alembic.
- Database: SQLite for local dev, PostgreSQL (Supabase) in production, switched by DATABASE_URL.
- Auth: JWT (access token with expiry) + bcrypt password hashing.
- Deployment: Dockerfile + docker-compose (backend + postgres) for local; backend on Render free tier, Expo/EAS preview build for the app.
- Everything must run on free tiers. No paid services required for the default setup.

## Users and auth
- Single role: shop owner. No public registration endpoint.
- Seed the owner account with a CLI script (`python -m app.scripts.create_owner`) that reads username/password from prompts or env.
- Login with username + password -> JWT. Token stored in expo-secure-store. Auto-logout on 401.

## Features
1. Login screen.
2. Add Customer screen: name (required), mobile (required), consent checkbox ("Customer agreed to receive WhatsApp messages", required to submit).
- Mobile accepts a 10-digit Indian number or full international number; normalize to E.164 (default country +91). Validate on app and backend.
- On submit: POST to backend, show loading, success and error states.
3. Customers list screen: newest first, pull-to-refresh, shows name, masked phone, time, message status badge (`PENDING` / `SENT` / `FAILED`), and a "Resend" action.
4. Settings screen: shows the message template preview and a Logout button.
5. Duplicate guard: if the same phone was added in the last 24 hours, warn the owner and let them confirm.

## WhatsApp sending (provider abstraction)
Create a `MessageProvider` interface in the backend with two implementations, selected by env var `MESSAGE_PROVIDER`:
- `wame` (default, free): backend returns a `wa_link` (`https://wa.me/<digits>?text=<url-encoded message>`). The mobile app opens it with `Linking.openURL` so the owner taps Send in WhatsApp. Mark the record SENT only after the owner confirms in the app.
- `cloud` (optional, paid per message): send a pre-approved TEMPLATE message through the WhatsApp Cloud API (`POST /{PHONE_NUMBER_ID}/messages`, template name from env, body parameter = customer name, optional image header URL from env). Store the returned message id. Handle failures and store the error reason. Read tokens only from env, never expose them to the mobile app.

Message text: "Thank you {name} for shopping at Tamkhuwa Traders! We truly appreciate your purchase. For any help, just reply to this message." Keep it transactional (no offers) so it is treated as a utility message.

## API (REST, versioned under `/api/v1`, OpenAPI docs enabled)
- `GET /health`
- `POST /auth/login`
- `GET /auth/me`
- `POST /customers` (create + trigger provider)
- `GET /customers` (pagination: limit/offset)
- `POST /customers/{id}/resend`
- `PATCH /customers/{id}/status` (mobile confirms a wa.me message was sent)

Use Pydantic schemas for all request/response bodies and consistent error format.

## Data model
customers: id, name, phone_e164 (indexed), consent (bool), status (enum), provider_message_id (nullable), error_reason (nullable), created_at, updated_at.
owners: id, username (unique), password_hash, created_at.
Use Alembic migrations.

## Security and reliability
- bcrypt hashing, JWT expiry, CORS from env, rate limit on `/auth/login`.
- Validate and sanitize all input; never log full phone numbers or tokens.
- `.env.example` for backend and mobile; no secrets committed; `.gitignore` set up.
- The free backend host sleeps when idle and can take ~1 minute to wake: set a 60s request timeout in the app, show a "Waking up server..." message and retry once.
- Handle network errors, empty states and loading states on every screen.

## Quality bar
- Backend: pytest tests for auth, phone normalization, customer creation, duplicate guard, and both providers (mock the HTTP call for `cloud`). Aim for useful tests, not boilerplate.
- Mobile: ESLint + Prettier, TypeScript strict, a few Jest tests (phone validation, Redux slices).
- Folder structure: feature-based on mobile (features/auth, features/customers), layered on backend (api, core, models, schemas, services, providers).
- README with: architecture diagram (text), local setup, env vars, how to deploy (Render + Supabase + EAS), how to switch to the Cloud API, and troubleshooting.

## Out of scope for now
Facebook automation, multi-shop support, payments, analytics dashboards.

## Working rules (also copy to `.github/copilot-instructions.md`)
- First produce a short plan and list any assumptions, then build.
- Work phase by phase and stop after each phase so I can review and commit.
- After each phase, run the tests/linters and fix failures before reporting done.
- Use current stable library versions; do not invent APIs. If unsure about an API, say so and check the official docs.
- Keep code simple, typed and commented where the logic is not obvious.
- Never hardcode secrets or put server tokens in the mobile app.
