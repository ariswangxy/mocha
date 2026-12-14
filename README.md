# Mocha

> **Your first foster. You're not alone.**

Mocha is a minimal AI companion for first-time foster cat caregivers. It helps from the cat's arrival, through daily care and bonding, to adoption day and goodbye. It remembers your cat, answers everyday questions, and suggests tasks and reminders. Nothing is added until you approve it.

There are three tabs: **Mocha** (the companion, and the home screen), **Calendar** and **Tasks**. A small icon in the top-right opens your cat's profile, the memory, and settings.

See [PRD.md](PRD.md) for the product requirements and implementation plan.

```
Mocha/
├── PRD.md              product requirements + plan
├── .env.example        backend configuration (copy to .env)
├── vercel.json         Vercel: web build, /api function, rewrites
├── requirements.txt    backend runtime dependencies (used by Vercel and by backend/)
├── api/index.py        Vercel Function entry point → backend/app/main.py
├── backend/            Python · FastAPI · Pydantic · SQLite / Postgres · OpenAI Responses API
│   ├── app/
│   │   ├── main.py         REST routes
│   │   ├── auth.py         accounts: scrypt passwords, bearer tokens
│   │   ├── ratelimit.py    rate limits kept in the database
│   │   ├── schemas.py      Pydantic models (API + tool-argument validation)
│   │   ├── repo.py         data access shared by the REST API and the agent
│   │   ├── recurrence.py   daily/weekly/monthly expansion
│   │   ├── db.py           schema + connection (SQLite locally, Postgres when DATABASE_URL is set)
│   │   └── agent/
│   │       ├── prompts.py  system prompt, context snapshot, turn note
│   │       ├── tools.py    tool schemas, validation, executors, proposal cards
│   │       ├── loop.py     the agent loop, confirmations, sessions
│   │       └── llm.py      OpenAI client wrapper
│   └── tests/              pytest (data layer, agent loop with a scripted model, accounts + isolation)
└── frontend/           TypeScript · React Native · Expo SDK 58 · Expo Router
    ├── design/tokens.css   the design tokens as CSS variables (see DESIGN.md)
    └── src/
        ├── app/            routes: (tabs)/index · calendar · tasks, plus profile · event · task sheets
        ├── components/     type, header, tab bar, chat, month grid, form controls, sign-in
        ├── lib/            api client, auth, types, dates, notifications, data-change store
        │                   (*.web.ts files are the web versions of native-only pieces)
        └── theme.ts        design tokens (documented in DESIGN.md: the fridge-door look, cocoa and cream)
```

## Running it locally

You need a Mac with Node 20+ and Python 3.12+, and an iPhone with **Expo Go** from the App Store. Both devices must be on the **same Wi-Fi**. Locally the backend uses a SQLite file, and anyone can create an account (there's no invite code unless you set one).

### 1. Backend

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt

# then paste your key into ../.env (see below)
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

**API key.** Create a key at platform.openai.com (API keys). Paste it into the `.env` file at the repo root after `OPENAI_API_KEY=`, then restart the backend. If `.env` doesn't exist, copy `.env.example` to `.env` first. `.env` is git-ignored, and the key is only read by the backend, so it never reaches the phone. Without a key the app still opens, and chat shows a message saying the key is missing.

`--host 0.0.0.0` lets your phone reach the server. If macOS asks whether Python may accept incoming connections, allow it. Check that it's running at http://localhost:8000/health.

### 2. App

```bash
cd frontend
npm install
npx expo start
```

Scan the QR code with the iPhone camera to open it in Expo Go. The app finds the backend on its own: it uses the address of the computer serving the bundle, on port 8000. If that doesn't work (for example over a tunnel), set the address under Profile → Settings → Server, or put `EXPO_PUBLIC_API_URL=http://<your-mac-ip>:8000` in `frontend/.env`.

The first screen asks you to sign in. Tap **New here? Create an account**. Each account has its own cat, chat, calendar, tasks and memory.

Local notifications work in Expo Go. Mocha asks for permission the first time there is a reminder to schedule.

To try the web version locally, run `npx expo start --web` (it uses the backend on `localhost:8000`).

**Using the deployed backend from Expo Go** (for example over a tunnel, when the phone can't reach your Mac): put `EXPO_PUBLIC_API_URL=https://<your-app>.vercel.app/api` in `frontend/.env` and restart Expo.

### 3. Tests

```bash
cd backend && .venv/bin/python -m pytest -q        # 50 tests on SQLite, no API key needed
cd backend && MOCHA_EVALS=1 .venv/bin/python -m pytest evals -v   # live conversation-style evals (uses the API key)
cd frontend && npx tsc --noEmit                    # typecheck
cd frontend && npm run build:web                   # production web build → frontend/dist
```

To run the same tests against Postgres, point them at an empty throwaway database (it is wiped): `MOCHA_TEST_DATABASE_URL=postgresql://user@localhost:5432/mocha_test .venv/bin/python -m pytest -q`.

The agent tests replace the model with a scripted fake. They check the confirmation flow, argument validation, memory, session rotation, and that the transcript stays append-only. The account tests check sign-in, that one user can never read or change another's data (through the API or through the agent's tools), the rate limits, and one-turn-at-a-time. They don't check the quality of real answers. The evals in `backend/evals/` do: they send one message per scenario (casual updates, emotional moments, care questions, urgent health concerns) through the real agent and model, check each reply with style rules and an LLM judge, and print every reply at the end. A real model varies from run to run, so read the replies, not just the pass count.

## Deploying to Vercel

One Vercel project serves both halves from the same domain:

- **Web app:** `vercel.json` builds the Expo web export (`frontend/dist`) and serves it as static files. Any path that isn't a file (for example `/calendar`) falls back to `index.html`.
- **Backend:** `api/index.py` runs the FastAPI app as a Python Vercel Function. Every `/api/*` request goes there, so the web app calls `/api/...` on its own domain. No URL is hard-coded and no CORS setup is needed.
- **Database:** Neon Postgres, connected through the Vercel Marketplace, which provides `DATABASE_URL`. Tables are created on the first request. On Vercel the backend refuses to start without a database instead of falling back to SQLite.
- **Secrets:** the OpenAI key is a Vercel environment variable read only by the function. The web build inlines only variables that start with `EXPO_PUBLIC_`, and there are none.

### One-time setup

1. **Project settings** (Settings → Build and Deployment):
   - Root Directory: empty (the repository root).
   - Framework Preset: **Other**.
   - Leave Build Command, Output Directory and Install Command un-overridden: `vercel.json` sets them.
   - Node.js Version: **22.x** or newer.
2. **Database:** Storage → Create Database → **Neon** (Marketplace) → connect it to this project for Production and Preview. This adds `DATABASE_URL` (pooled, used by Mocha) and related variables.
3. **Environment variables** (Settings → Environment Variables):

   | Name | Value | Notes |
   |---|---|---|
   | `OPENAI_API_KEY` | your key | Mark it **Sensitive**. Production (and Preview if you use previews). |
   | `MOCHA_SIGNUP_CODE` | an invite code you choose | Needed to create accounts. Without it, sign-up is closed on Vercel. |
   | `MOCHA_DEMO` | `on` | Shows **Try the demo** on the first screen (see below). Leave it unset to hide the demo. |
   | `DATABASE_URL` | added by the Neon integration | Don't type it yourself. |
   | `MOCHA_MODEL`, `MOCHA_REASONING_EFFORT` | optional | Defaults: `gpt-5.4-mini`, `low`. |
   | `MOCHA_CHAT_PER_10MIN`, `MOCHA_CHAT_PER_DAY`, `MOCHA_GLOBAL_CHAT_PER_DAY`, `MOCHA_API_PER_MINUTE`, `MOCHA_LOGIN_PER_15MIN`, `MOCHA_SIGNUP_PER_HOUR` | optional | Rate limits. Defaults: 20, 200, 1000, 120, 10, 5. |

4. **Redeploy** (Deployments → ⋯ → Redeploy), so the build sees the new variables.
5. **Check it:** `https://<your-app>.vercel.app/api/health` should show `"database":"postgres"` and `"signup":"invite"`. Then open the site, tap **New here? Create an account**, and enter the invite code.

### Demo mode (for a portfolio)

With `MOCHA_DEMO=on`, the first screen leads with **Try the demo**. One tap creates a throwaway account for that visitor, with nothing to fill in. It comes seeded with a sample foster kitten (Biscuit, day 4 of settling in), a vet visit and rescue check-ins on the calendar, a few tasks, rescue instructions in memory, and a welcome message with suggested questions. The AI is the real one, so visitors see the actual agent, its tool calls and the confirmation step.

- Each visitor gets their own account, so nobody sees anyone else's chat.
- A demo account gets `MOCHA_DEMO_CHAT_LIMIT` model turns (default 15). It and its data are deleted after `MOCHA_DEMO_HOURS` (default 24), and the next demo start sweeps expired ones.
- New demos are limited per IP (`MOCHA_DEMO_PER_HOUR`, default 10), and `MOCHA_GLOBAL_CHAT_PER_DAY` still caps total OpenAI use.
- Demo accounts can't be signed into with a password, and **Exit demo** in Profile leaves.
- Real accounts still need the invite code: "Have an account? Sign in" is one tap away.

On a wide browser the app shows as a centered phone-width column, so desktop visitors see it the way it looks on a phone.

**Phone builds pointed at the deployment:** set `EXPO_PUBLIC_API_URL=https://<your-app>.vercel.app/api` when building (EAS environment variables, or `frontend/.env` for Expo Go). A production build without it shows a clear error instead of guessing a local address.

## How the agent works

```
user message
  → session (frozen system prompt: instructions + cat profile + memories + earlier summaries)
  → append: user text, then a system note with the local time (+ fresh snapshot if you edited the profile)
  → OpenAI Responses API (native function calling)
       read tools     list_events · list_tasks · search_history          → run now, loop continues
       memory tools   remember · forget · update_cat_profile             → run now, quiet notice in chat
       action tools   create/update/delete_event · create/update/delete_task
                      → validated, then HELD as a proposal card
  → user taps Confirm → held calls run → outputs go back to the model → short acknowledgement
           taps Not now → "declined" results recorded; no extra model call
           keeps chatting → proposal dismissed; the next turn tells the model it wasn't done
```

### Architecture decisions

1. **Hand-written loop on the OpenAI Responses API, no framework.** The confirmation step means pausing the loop partway, saving it, and resuming after a tap. A hand-written loop (`agent/loop.py`) is easier to follow than adapting a framework to do that. No LangChain, LangGraph or vector database is used.
2. **Three kinds of tool.** Calendar and task changes need your confirmation. Memory and profile saves run immediately, because asking for each one would make the conversation tedious. They show up as a visible note in the chat and can be edited or deleted in Profile. Read tools just run.
3. **Every tool argument is validated with Pydantic before anything runs.** The same models validate the REST API, so the agent can't do anything the UI couldn't. Invalid arguments go back to the model as an `is_error` tool result explaining the problem, and it corrects itself. Proposals are validated when they are made (so you never confirm something impossible) and again when they run.
4. **Memory without a vector database.** One cat has a small number of facts. All memories (with ids) go into the session's system prompt, and older conversations are summarized into it. `search_history` does a keyword search over past chat when something older comes up. Instructions from the rescue or vet are their own memory category, and the prompt treats them as authoritative.
5. **Sessions and an append-only transcript.** Within a session, nothing already sent to the model is ever edited. The instructions and tools are frozen, and per-turn context (the time, profile changes) is appended as a `developer` message after your text. Each reply's output items, including encrypted reasoning items, are stored and replayed exactly. That lets the model keep its train of thought across tool calls while requests stay stateless (`store: false`, so OpenAI keeps no copy of the conversation). It also keeps the prompt prefix identical between turns, so the prompt cache works. A session rotates after 6 idle hours or 150 transcript items, and the old one is summarized into the next. A failed turn is rolled back completely, so every function call in the history always has its output, which the API requires.
6. **Model settings.** The default is `gpt-5.4-mini`, a cost-efficient model with native function calling, run at `reasoning.effort: low`. Change it with `MOCHA_MODEL` and `MOCHA_REASONING_EFFORT` in `.env`; leave the effort empty for a non-reasoning model. Function tools use `strict: false` because several parameters are optional. Every call is still validated with Pydantic before it runs. If the model refuses a request, the turn isn't recorded and the user sees a gentle message pointing to the rescue or vet.
7. **Times are local wall-clock strings** (`2026-12-11T14:00`) in your single time zone. For one user in one time zone this is simplest, and "every evening at 8 PM" stays 8 PM across daylight-saving changes.
8. **Notifications are scheduled on the device.** The server expands recurrences, and the app schedules the next 14 days of reminders as one-off notifications. It reschedules whenever data changes or the app comes to the foreground, staying under iOS's limit of 64 pending notifications. This works the same on iOS and Android and needs no push server.
9. **One SQL dialect, two engines.** The code writes plain SQL with `?` placeholders. `db.py` runs it on SQLite locally and on Postgres (psycopg, Neon's pooled connection) when `DATABASE_URL` is set. There's no ORM or migration framework, and tables are created at startup. A database from before accounts existed is moved aside to `mocha.pre-accounts.db` rather than guessed at.
10. **Onboarding is a conversation.** On first launch the chat shows two quick replies ("preparing" or "already here"). The agent then learns the basics one question at a time and saves them with `update_cat_profile`. There are no forms and no extra screens.
11. **Accounts, kept minimal.** Username and password, no email. Passwords are hashed with scrypt from the standard library, and a sign-in returns a random bearer token. The server stores only the token's SHA-256, and the phone keeps the token in the Keychain/Keystore (`localStorage` on the web). Every user-owned row has a `user_id`, and every query filters on it, including the agent's tools. Another user's row is simply "not found". The signed-in user travels in a context variable set by the auth dependency, and with no user set the data layer refuses to run.
12. **Rate limits and one turn at a time, in the database.** Serverless instances share nothing in memory, so counters are fixed windows in a `rate_limits` table. The limits cover chat turns per user (per 10 minutes and per day), all chat turns per day (a ceiling on OpenAI spend), signed-in requests per user, and sign-in attempts and sign-ups per IP. They return 429 with `Retry-After`. A user's chat turn is claimed with a short lease on their `users` row, so a double tap or a second device gets "still working" instead of two turns interleaving.

### Data model

`users` · `auth_tokens` (token hashes) · `rate_limits` · `pet` (one row per user: name, foster_stage, arrival_date, age, sex, coat, weight, foster_org, org_contact, vet, notes) · `settings` · `events` (title, start, end, all_day, category, recurrence, recurrence_until, reminder_minutes, notes) · `tasks` (title, due_date, due_time, recurrence, completed) · `memories` (content, category, source) · `sessions` + `api_items` (exact model transcript) · `feed` (what the chat shows) · `pending_actions` (proposals waiting for a decision).

### REST API

Locally the routes are at the root (`http://localhost:8000/tasks`); on Vercel they're under `/api` (`/api/tasks`). The app accepts both. Everything except `/health`, `/auth/signup` and `/auth/login` needs `Authorization: Bearer <token>`.

| Method | Path | |
|---|---|---|
| GET | `/health` | status, model, database engine, sign-up mode |
| POST | `/auth/signup` | `{username, password, invite_code?}` → `{token, username}` |
| POST | `/auth/login` | `{username, password}` → `{token, username}` |
| POST | `/auth/demo` | `{timezone}` → a new seeded demo account (only with `MOCHA_DEMO=on`) |
| GET / POST | `/auth/me`, `/auth/logout` | who am I · revoke this token |
| GET/PATCH | `/pet`, `/settings` | profile, caregiver name, time zone |
| GET | `/events?start=&end=` | occurrences in range (recurrences expanded) |
| GET/POST/PATCH/DELETE | `/events`, `/events/{id}` | |
| GET/POST/PATCH/DELETE | `/tasks`, `/tasks/{id}` | |
| POST | `/tasks/{id}/complete`, `/tasks/{id}/uncomplete` | completing a repeating task creates the next one |
| GET/POST/PATCH/DELETE | `/memories`, `/memories/{id}` | |
| GET | `/chat/feed?before_id=&limit=` | chat history for display |
| POST | `/chat` | `{message, timezone}` → new feed items + which data changed |
| POST | `/chat/actions/{id}` | `{approve}` → confirm or decline a proposal |
| DELETE | `/chat` | start a fresh conversation (memories are kept) |

## Configuration

All settings are in [.env.example](.env.example): `OPENAI_API_KEY`, `MOCHA_MODEL`, `MOCHA_REASONING_EFFORT`, `DATABASE_URL`, `MOCHA_DB_PATH`, `MOCHA_SIGNUP_CODE`, `MOCHA_TOKEN_DAYS`, `MOCHA_DEMO` and its limits, the rate limits, `MOCHA_SESSION_IDLE_HOURS`, `MOCHA_SESSION_MAX_ITEMS`, and `EXPO_PUBLIC_API_URL` for the app.

## Known limitations (MVP)

- Accounts are deliberately minimal: there's no password reset, email verification or account deletion yet. Keep the invite code private, because whoever has it can create an account and use your OpenAI credit (within the rate limits).
- The web app can't schedule reminders, so those need the phone app. Everything else works in the browser.
- Editing a repeating event changes the whole series. You can't change or skip a single occurrence yet.
- Reminders are scheduled 14 days ahead. Open the app at least every two weeks to keep them topped up.
- Replies arrive whole rather than streamed word by word. A typing indicator shows while Mocha thinks.
- One cat per account, iOS first. Android works in Expo Go but has had less polish.
