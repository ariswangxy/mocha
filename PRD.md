# Mocha — Product Requirements

> **Your first foster. You're not alone.**

## 1. Vision

Mocha is a personal AI companion for **first-time foster cat caregivers**. It guides you through the whole fostering journey: preparing for the cat's arrival, the first nervous days, daily care and bonding, getting the cat ready for adoption, and saying goodbye.

It should feel like a knowledgeable friend who has fostered many cats and remembers yours. It should not feel like a pet-management app. The agent comes first. The Calendar and Tasks tabs are tools the agent uses for you.

The idea came from fostering a cat for the first time. Fostering brings a stream of new routines, shelter and vet instructions, small worries and questions like "is this normal?", and nothing held all of it in one place.

**Every feature must serve one of three purposes:**
1. Understanding my foster cat
2. Remembering something important
3. Helping me take care of her

If a feature serves none of these, it doesn't ship.

## 2. Users

- **Primary:** someone fostering a cat for the first time, through a shelter or rescue. They care a lot, but they're unsure what's normal, what's urgent and what the rescue expects of them.
- **Secondary:** someone preparing for their first foster cat who hasn't brought one home yet.
- **Version 1 scope:** one user and one foster cat. No accounts, no sharing, no multi-pet support.

## 3. Experience principles

- **Quiet and homey.** A cream ground, cocoa ink and pill buttons, Hanken Grotesk for the interface and Literata for Mocha's own voice, and plenty of whitespace (see `DESIGN.md`). Mocha's suggestions are paper notes held by a caramel magnet, the one accent in the app; nothing is added until you confirm. No dashboards, charts, badges, streaks or other gamification.
- **Conversational first.** The app opens on the Agent tab, and everything in Mocha can be done from there, including onboarding.
- **Reassuring, never alarmist.** It normalizes what's normal ("hiding for the first few days is expected") and is clear and direct when something needs a vet.
- **Deferential to the people in charge.** The foster organization and the veterinarian have the final say. Mocha never contradicts, reinterprets or changes their instructions.
- **Asks before acting.** The agent proposes tasks and reminders, and the user approves them. Nothing on the calendar or task list changes without a tap.

## 4. Fostering stages

The agent keeps track of where the user is in the journey (`foster_stage` on the cat's profile) and adjusts its guidance to match:

| Stage | What Mocha focuses on | Typical proactive suggestions (proposed for approval) |
|---|---|---|
| **Preparing** | Supplies, a safe room, cat-proofing, questions to ask the rescue | Supply checklist, set up the safe room, save the rescue's emergency contact |
| **Settling in** (first ~2 weeks) | Decompression, hiding, appetite, litter habits, gentle first interactions | Daily check of eating, litter and energy; first vet visit |
| **Daily care & bonding** | Routines, play, socialization, enrichment, health observations | Play sessions, weight checks, medication and vaccine reminders |
| **Adoption prep** | Writing a bio, photos, meet-and-greets, notes for the adopter | Write the adopter handoff notes, attend the adoption event |
| **Goodbye** | The handoff, grief and pride, deciding whether to foster again | Pack her belongings and favorite toys, send the handoff notes, a gentle check-in after |

Stages move forward conversationally. When the user says "she has a meet-and-greet Saturday", the agent updates the stage.

## 5. Features

### 5.1 Agent (default tab)

| Capability | Behavior |
|---|---|
| **Onboarding in chat** | On first launch, the chat opens with a short welcome and two quick replies: *"I'm preparing for a foster cat"* and *"My foster cat is already here"*. From there the agent asks, one question at a time, about the cat's name, age, arrival date, the foster organization and any instructions they gave. It saves each answer to the profile. There is no form and no extra screen. |
| **Natural chat** | Behavior, feeding, litter, health education, socialization, bonding, adoption, the emotions of fostering. |
| **Persistent memory** | The agent saves durable facts on its own (preferences, routines, health history, quirks, instructions). Each save appears in the chat as a quiet "Remembered …" note, and the user can review, edit or delete any memory under Profile. |
| **Org and vet instructions** | Instructions from the foster organization or vet are saved as a separate memory type with their source, for example *"Rescue: no free-feeding; 1/4 cup wet food 3×/day"*. The agent treats them as authoritative. If its general advice would conflict, it follows the instruction and suggests checking with the org or vet. |
| **Proactive suggestions** | When it would genuinely help, the agent proposes tasks and reminders that fit the cat's stage and needs, and the user approves them. It suggests at most a few items at a time and doesn't nag. |
| **Calendar and task actions** | Create, update, delete and complete events and tasks in natural language. |
| **Confirmation** | Every calendar or task change appears first as a proposal card (Confirm / Not now). Nothing changes until the user confirms. If the user replies without confirming, the proposal is dropped. |
| **Grounding** | Before answering, the agent receives the cat's profile and stage, saved memories and instructions, summaries of recent sessions and the current local time. It reads the calendar and tasks with tools when it needs them. |
| **Continuity** | The full chat history stays visible. Each older conversation session is summarized, and the summaries go into new sessions. The agent can also search past conversations. |
| **Health guardrails** | Educational guidance only. No diagnoses, no changes to doses or schedules a vet or rescue set, and urgent symptoms are sent straight to the rescue's emergency line or a vet. Examples of urgent symptoms: not eating for 24 hours or more (sooner for kittens), straining in the litter box, labored breathing, lethargy. |

Example prompts: *"Why does Mocha sleep next to me?"* · *"She doesn't like her food when I add water."* · *"Remind me to buy chicken pâté tomorrow."* · *"Schedule her vet appointment for Friday at 2 PM."* · *"My vet told me to give her medication every evening at 8 PM. Set up reminders."* · *"What should I know as a first-time foster parent?"* · *"She's been hiding under the bed for two days. Is that okay?"* · *"How do I say goodbye when she gets adopted?"*

### 5.2 Calendar
- Minimal month grid, with small category-colored dots on days that have events, and the selected day's agenda below.
- Event types: vet, medication, care, foster org (check-ins, adoption events) and other. Events can be all-day or timed.
- Create, edit and delete events.
- Events can repeat daily, weekly or monthly, with an optional end date. Edits apply to the whole series in version 1.
- Each event can have a local notification: at the event time, or 15 minutes, 1 hour or 1 day before.

### 5.3 Tasks
- One checklist with three sections. **Today** holds tasks that are overdue, due today or undated. **Upcoming** holds future tasks. **Completed** is collapsed.
- Create, edit, complete, uncomplete and delete tasks.
- Due date and due time are optional. A task with a due time triggers a local notification.
- Tasks can repeat daily, weekly or monthly. Completing a repeating task creates the next one.

### 5.4 Profile (small icon, top right; a sheet, not a tab)
- **Your cat:** name, foster stage, arrival date, age, sex, coat or breed, weight, foster organization and its contact, vet, notes.
- **Memory:** everything the agent remembers, with org and vet instructions marked. Each memory can be edited or deleted, and you can add your own.
- **Settings:** your name, notifications, server address and "Start a fresh conversation" (this keeps memories).

The event and task editors open as sheets from their own tabs. There are no other screens.

## 6. Non-goals (version 1)
No subscriptions, social features, multiple pets, dogs or other species, analytics, server push notifications, photo or vision analysis, or voice. No dashboards or progress tracking. No LangChain, LangGraph, vector databases or multi-agent frameworks.

**Added for cloud deployment:** minimal accounts (username + password, invite code to sign up), per-user data isolation, and rate limits. Deployed on Vercel (web app + Python function) with Neon Postgres. No password reset, email or social sign-in.

## 7. Architecture summary

```
iPhone (Expo Go)                       Mac (same Wi-Fi)
┌──────────────────────────┐  REST   ┌──────────────────────────────────┐
│ React Native + Expo       │ ──────▶ │ FastAPI + Pydantic                │
│ Expo Router (3 tabs)      │         │ SQLite locally · Neon Postgres    │
│ Expo Notifications (local)│ ◀────── │ Agent loop ──▶ OpenAI API (tools) │
└──────────────────────────┘         └──────────────────────────────────┘
```

Key decisions (more detail in README.md → Architecture decisions):
1. **Hand-written agent loop** on the OpenAI Responses API with native function calling. A manual loop gives the human-in-the-loop pause that confirmation needs.
2. **Read tools run right away. Write tools pause.** The backend saves the proposed calls, returns a proposal card, and runs them only after the user confirms. Proactive suggestions use this same path.
3. **Memory and profile saves don't need confirmation.** They are visible and reversible, and asking every time would break the conversational feel. Onboarding answers are saved this way.
4. **Session-based context.** Within a session the transcript is append-only, which keeps the prompt cache warm and the model's preserved reasoning valid. Sessions rotate after inactivity or length, and the old session is summarized into the next one.
5. **Local wall-clock times.** Event times are stored as local times (e.g. `2026-12-11T14:00`) in the user's single time zone, so "every day at 8 PM" stays 8 PM across daylight-saving changes.
6. **Notifications are scheduled on the device.** The app reschedules the next 14 days of reminders whenever data changes or the app returns to the foreground. This stays well under the iOS limit of 64 pending notifications.
7. **Plain SQL on SQLite or Postgres.** SQLite locally, Neon Postgres in the cloud, through one small module and no ORM. The schema is small and created at startup.

## 8. Success criteria for the MVP
- On first launch, the user taps "My foster cat is already here". The agent asks the cat's name and a few basics, and saves them to the profile without a form.
- Once the user says they're preparing, the agent proposes a short supply checklist. On Confirm, the items appear in Tasks.
- "My vet told me to give her medication every evening at 8 PM. Set up reminders." saves the vet instruction to memory, proposes a daily 8 PM medication event, and after Confirm the event appears in Calendar with a notification.
- "Remind me to buy chicken pâté tomorrow" creates a task due tomorrow after confirmation.
- A fact mentioned once ("she hates wet food with water") is remembered and used in a later, separate conversation.
- Health questions get warm, educational answers that point to the rescue or vet when appropriate. They never include a diagnosis or a changed dose.

## 9. Implementation plan

| # | Step | Output |
|---|---|---|
| 1 | Inspect the environment | Node 22, Python 3.14, empty directory, no Expo CLI needed (`npx`) |
| 2 | PRD + plan | This document |
| 3 | Set up Expo | `frontend/` from the SDK 58 TypeScript template, plus Expo Router |
| 4 | Design system + navigation | `theme.ts`, type components, custom quiet tab bar, profile icon |
| 5 | Backend + DB | FastAPI app, SQLite schema, Pydantic schemas, CRUD repositories |
| 6 | Calendar + Tasks | REST endpoints, recurrence expansion, month grid, agenda, checklist, editors |
| 7 | Agent | Foster-focused system prompt, OpenAI client, chat endpoint, chat UI with onboarding quick replies |
| 8 | Memory + tools | Memory store (with an instruction type), tool schemas, argument validation, confirmation flow, session summaries |
| 9 | Notifications + recurrence | Device-side scheduling for the next 14 days of occurrences and timed tasks |
| 10 | Test + refine | pytest for repositories, recurrence and the agent loop (scripted fake model). Type-check and bundle the app |
