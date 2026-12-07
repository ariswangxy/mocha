# Mocha

> **Your first foster. You're not alone.**

Mocha is a minimal AI companion for first-time foster cat caregivers. It helps from the cat's arrival, through daily care and bonding, to adoption day and goodbye. It remembers your cat, answers everyday questions, and suggests tasks and reminders. Nothing is added until you approve it.

There are three tabs: **Mocha** (the companion, and the home screen), **Calendar** and **Tasks**. A small icon in the top-right opens your cat's profile, the memory, and settings.

See [PRD.md](PRD.md) for the product requirements and implementation plan.

```
Mocha/
├── PRD.md              product requirements + plan
├── .env.example        backend configuration (copy to .env)
├── backend/            Python · FastAPI · Pydantic · SQLite · OpenAI Responses API
│   ├── app/
│   │   ├── main.py         REST routes
│   │   ├── schemas.py      Pydantic models (API + tool-argument validation)
│   │   ├── repo.py         data access shared by the REST API and the agent
│   │   ├── recurrence.py   daily/weekly/monthly expansion
│   │   ├── db.py           SQLite schema + connection
│   │   └── agent/
│   │       ├── prompts.py  system prompt, context snapshot, turn note
│   │       ├── tools.py    tool schemas, validation, executors, proposal cards
│   │       ├── loop.py     the agent loop, confirmations, sessions
│   │       └── llm.py      OpenAI client wrapper
│   └── tests/              pytest (data layer + agent loop with a scripted model)
└── frontend/           TypeScript · React Native · Expo SDK 58 · Expo Router
    └── src/
        ├── app/            routes: (tabs)/index · calendar · tasks, plus profile · event · task sheets
        ├── components/     type, header, tab bar, chat, month grid, form controls
        ├── lib/            api client, types, dates, notifications, data-change store
        └── theme.ts        design tokens
```

## Running it locally

You need a Mac with Node 20+ and Python 3.11+, and an iPhone with **Expo Go** from the App Store. Both devices must be on the **same Wi-Fi**.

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

Local notifications work in Expo Go. Mocha asks for permission the first time there is a reminder to schedule.

### 3. Tests

```bash
cd backend && .venv/bin/python -m pytest -q        # 23 tests, no API key needed
cd frontend && npx tsc --noEmit                    # typecheck
```

The agent tests replace the model with a scripted fake. They check the confirmation flow, argument validation, memory, session rotation, and that the transcript stays append-only. They don't check the quality of real answers. Try those by chatting.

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
9. **SQLite through the standard library.** Nine small tables are created at startup, with no ORM or migrations.
10. **Onboarding is a conversation.** On first launch the chat shows two quick replies ("preparing" or "already here"). The agent then learns the basics one question at a time and saves them with `update_cat_profile`. There are no forms and no extra screens.

### Data model

`pet` (one row: name, foster_stage, arrival_date, age, sex, coat, weight, foster_org, org_contact, vet, notes) · `settings` · `events` (title, start, end, all_day, category, recurrence, recurrence_until, reminder_minutes, notes) · `tasks` (title, due_date, due_time, recurrence, completed) · `memories` (content, category, source) · `sessions` + `api_items` (exact model transcript) · `feed` (what the chat shows) · `pending_actions` (proposals waiting for a decision).

### REST API

| Method | Path | |
|---|---|---|
| GET | `/health` | status + model |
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

All settings are in [.env.example](.env.example): `OPENAI_API_KEY`, `MOCHA_MODEL`, `MOCHA_REASONING_EFFORT`, `MOCHA_DB_PATH`, `MOCHA_SESSION_IDLE_HOURS`, `MOCHA_SESSION_MAX_ITEMS`, and `EXPO_PUBLIC_API_URL` for the app.

## Known limitations (MVP)

- **No authentication.** Anyone on your Wi-Fi who can reach port 8000 can read your data and use your API credits. Run the backend only on a trusted network, and don't expose it to the internet.
- Editing a repeating event changes the whole series. You can't change or skip a single occurrence yet.
- Reminders are scheduled 14 days ahead. Open the app at least every two weeks to keep them topped up.
- Replies arrive whole rather than streamed word by word. A typing indicator shows while Mocha thinks.
- One user, one cat, iOS first. Android works in Expo Go but has had less polish.
