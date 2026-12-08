# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

One design language everywhere: the Expo app runs on iPhone (first), Android and the web (with a desktop layout at 860px and wider). It does not follow Apple's or Google's native visual styles.

## Users

- **Primary audience, right now: portfolio viewers.** Recruiters, hiring managers and peers who open the live site (mocha-ruby.vercel.app) to judge the work. Most arrive on a desktop browser, tap **Try the demo**, and spend a few minutes with a seeded sample cat. The fosterer story is the case study they are evaluating.
- **The product's in-world user: a first-time foster cat caregiver.** Someone fostering through a shelter or rescue, who cares a lot but is unsure what's normal, what's urgent and what the rescue expects. Also someone preparing for their first foster cat. Every screen must still make sense and feel right for this person, because that is what the portfolio viewer is judging.

## Product Purpose

Mocha is an AI companion for first-time foster cat caregivers: a knowledgeable friend who remembers your cat. It guides the whole journey (preparing, settling in, daily care, adoption prep, goodbye), answers everyday "is this normal?" questions, remembers instructions and habits, and proposes reminders and tasks that the user approves.

Success, for the portfolio: a viewer understands the product and its craft within a minute of the demo, and the agent visibly does useful work (remembers, proposes, schedules). Success, in-world: a first-time fosterer feels less alone and nothing important is forgotten.

## Positioning

An agent first, not a pet-management app. Calendar and Tasks are tools the agent uses for you. It asks before acting (every calendar or task change is a proposal card the user confirms), and it defers to the rescue and the vet: their instructions are stored as authoritative and never contradicted.

## Operating Context

- **Portfolio viewing:** desktop browser, a short visit, the one-tap demo (a throwaway account with a sample foster kitten, Biscuit, three days in, with seeded memories, events and tasks; 15 demo chat messages; deleted after 24 hours).
- **In-world use:** mostly on a phone, in short moments during the day (a worry, a feeding question, a reminder to set), plus vet visits, rescue check-ins and instructions from the foster organization.
- Three tabs: Mocha (chat, the default), Calendar, Tasks. Profile, memory and settings live in a sheet opened from the top right (the sidebar on desktop). Onboarding happens in the chat, not in forms.

## Capabilities and Constraints

- Stack: Expo SDK 58 / React Native / Expo Router frontend; FastAPI backend on Vercel Functions; Neon Postgres in the cloud, SQLite locally; OpenAI Responses API with tool calling. The OpenAI key stays server-side.
- Accounts: username and password, invite code required for sign-up on the live site; per-user data isolation; rate limits on chat and the API. Demo mode is controlled by the `MOCHA_DEMO` setting.
- Agent: persistent memory (with a separate, authoritative type for rescue/vet instructions), foster stages, proactive suggestions (a few at a time, never nagging), calendar and task actions behind confirmation, session summaries and history search.
- Health guardrails: educational guidance only; no diagnoses, no changes to doses or schedules set by a vet or rescue; urgent symptoms go straight to the rescue's emergency line or a vet.
- Local notifications for events and tasks on the phone app only (not on the web).
- Every feature must serve one of three purposes: understanding my foster cat, remembering something important, helping me take care of her. If it serves none, it doesn't ship.

## Brand Commitments

- Name **Mocha**; tagline **"Your first foster. You're not alone."**
- Voice: warm, calm, plain; reassuring, never alarmist; clear and direct when something needs a vet.
- No dashboards, charts, badges, streaks or other gamification.
- The visual system (DESIGN.md) is Mocha's own: "the fridge door", cocoa and cream, with Mocha's suggestions pinned as paper notes under a caramel magnet. It replaced an earlier look borrowed from lovable.dev in December 2026.

## Evidence on Hand

- The live deployment and the seeded demo (sample cat Biscuit, sample rescue and clinic, all marked as demo).
- The founder's own first-foster experience, which inspired the product (PRD.md).
- PRD.md, README.md and DESIGN.md in the repository; automated tests for the backend (accounts, isolation, rate limits, demo, agent loop).
- **No real users, testimonials, usage numbers, partner rescues or press.** Future work must not invent any.

## Product Principles

1. **The agent does the work.** Show the agent remembering, proposing and scheduling; the tabs are where its work lands.
2. **Ask before acting.** Nothing changes on the calendar or task list without the user's confirmation.
3. **The rescue and the vet have the final say.** Their instructions outrank general advice.
4. **Calm over clever.** Reassure, don't alarm; quiet surfaces over feature noise.
5. **Legible in a minute.** A portfolio viewer should grasp what Mocha is and why it is well made from the demo alone.
