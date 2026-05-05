# Events Module — Architecture Guide

> This document describes the full architecture of the `events` module.
> Read it **before** writing any code in this module.

---

## Overview

This module implements a **multiplayer typing competition system**. Users create events, invite participants, and compete across multiple timed rounds. The architecture follows **Domain-Driven Design (DDD)** with clear separation into four layers:

```
events/
├── domain/          # Entities, enums, events, repository interfaces
├── app/             # Use cases, service layer, repository abstractions
├── infra/           # Prisma repos, listeners, cron jobs, BullMQ processors
└── presentation/    # Controllers, gateways (WebSocket), DTOs/inputs
```

---

## Domain Entities

### `EventEntity`
The aggregate root. Represents a typing competition.

| Property            | Description                                           |
|---------------------|-------------------------------------------------------|
| `status`            | Lifecycle state (see **Event Status** below)          |
| `type`              | `PUBLIC` or `PRIVATE`                                 |
| `roundsCount`       | Total number of rounds configured                     |
| `currentRound`      | Round currently in progress (1-indexed, 0 = not started) |
| `betweenRoundsDelay`| Seconds of pause between rounds (default: 30)         |
| `participants`      | Array of `EventParticipantEntity`                     |
| `category`          | Text category (`ANIME`, `FUNCTIONS`, `ALGORITHMS`, `RANDOM`) |
| `difficulty`        | Difficulty level (`EASY`, `MEDIUM`, `HARD`, `EXTREME`, `RANDOM`) |
| `baseXp`            | Base XP for ranking rewards                           |

**Key methods:**
- `nextRound()` — increments `currentRound` and returns it; returns `undefined` if all rounds are done.
- `getNextRound()` — read-only peek at next round (does NOT increment).
- `getActiveParticipants()` — returns participants with status `PLAYING` or `ACCEPTED`.
- `allParticipantsGone()` — true if every participant abandoned.
- `enterBetweenRounds()` / `resumeFromBetweenRounds()` — transitions between `ACTIVE` ↔ `BETWEEN_ROUNDS`.
- `finish()` — marks event as `FINISHED` and marks all participants as finished.

### `EventParticipantEntity`
Represents a user inside an event.

| Status      | Meaning                                    |
|-------------|--------------------------------------------|
| `INVITED`   | Received invite, hasn't responded          |
| `ACCEPTED`  | Accepted invite, waiting for event start   |
| `PLAYING`   | Actively playing (set on `event.start()`)  |
| `ABANDONED` | Left mid-event                             |
| `FINISHED`  | Event ended for this participant           |

**Key methods:**
- `addScore(score)` — accumulates round score into `totalScore`.
- `isActive()` — returns `true` if `PLAYING` or `ACCEPTED`.

### `EventRoundEntity`
Represents a single round within an event.

| Status    | Meaning                         |
|-----------|---------------------------------|
| `WAITING` | Created but not started         |
| `ACTIVE`  | Currently running               |
| `FINISHED`| Round completed                 |

### `EventRoundResultEntity`
Stores one participant's typing performance for one round. Calculates `wpm`, `accuracy`, `score`, `completionRate`, `errorRate`.

---

## Event Status Lifecycle

```
WAITING ──▶ SCHEDULED ──▶ ACTIVE ──▶ BETWEEN_ROUNDS ──▶ ACTIVE ──▶ ... ──▶ FINISHED
   │                         │                                                  ▲
   │                         └───────── (all abandoned) ────────────────────────┘
   └─ (no scheduledAt) ─▶ ACTIVE ──▶ ...
```

- `WAITING` → event just created, waiting for participants / config.
- `SCHEDULED` → has a `scheduledAt` date; a cron job starts it automatically.
- `ACTIVE` → a round is currently in progress.
- `BETWEEN_ROUNDS` → pause between rounds (countdown shown to users).
- `FINISHED` → all rounds done or all participants abandoned.

---

## Use Cases

### Event Lifecycle
| Use Case                 | Trigger                          | Action                                     |
|--------------------------|----------------------------------|--------------------------------------------|
| `CreateEventUseCase`     | HTTP (creator)                   | Creates event + adds creator as participant |
| `ScheduleEventUseCase`   | HTTP (creator)                   | Transitions `WAITING` → `SCHEDULED`        |
| `StartEventUseCase`      | HTTP or Cron                     | Transitions to `ACTIVE`, marks participants `PLAYING`, emits `EVENT.STARTED` |
| `FinishEventUseCase`     | Internal (close-round / abandon) | Marks `FINISHED`, calculates winner XP, emits `EVENT.FINISHED` |

### Round Lifecycle
| Use Case                    | Trigger                              | Action                                     |
|-----------------------------|--------------------------------------|--------------------------------------------|
| `StartRoundUseCase`         | Listener (`EVENT.STARTED` or `EVENT.BETWEEN_ROUNDS`) | Increments round, picks random text, emits `EVENT.ROUND_STARTED` |
| `SubmitRoundResultsUseCase` | HTTP (participant via gateway)       | Saves result, adds score, emits `EVENT.RESULT_SUBMITTED`. **If all active participants submitted → calls `CloseRoundUseCase` immediately** (early round closure). |
| `CloseRoundUseCase`         | BullMQ timer OR early closure        | Sets `BETWEEN_ROUNDS`, emits `EVENT.ROUND_FINISHED`, then either `EVENT.BETWEEN_ROUNDS` (next round) or finishes event |

### Participants
| Use Case                  | Trigger     | Action                              |
|---------------------------|-------------|-------------------------------------|
| `InviteParticipantUseCase`| HTTP        | Adds participant, emits `EVENT.INVITE` |
| `AcceptInviteUseCase`     | HTTP        | Transitions participant `INVITED` → `ACCEPTED` |

### Queries
| Use Case                           | Description                     |
|------------------------------------|---------------------------------|
| `GetEventUseCase`                  | Fetch single event by ID        |
| `GetEventsUseCase`                 | Fetch events for a user         |
| `GetPublicEventsUseCase`           | Fetch public events             |
| `GetEventRankingUseCase`           | Calculate ranking by totalScore |
| `GetUserEventWinsUseCase`          | Count of events won by user     |
| `GetUserEventXpTransactionsUseCase`| XP history from events          |

---

## Domain Events & Listener

All domain events extend `DomainEvent` and are published via `EventBusPort` (backed by NestJS `EventEmitter2`).

| Event Name               | Class                            | Payload                                              |
|--------------------------|----------------------------------|------------------------------------------------------|
| `EVENT.STARTED`          | `EventStartedEvent`              | `eventId`, `eventName`                               |
| `EVENT.FINISHED`         | `EventFinishedEvent`             | `eventId`, `eventName`                               |
| `EVENT.INVITE`           | `EventInviteEvent`               | `recipientId`, `eventId`, `eventName`                |
| `EVENT.ROUND_STARTED`    | `RoundStartedEvent`              | `eventId`, `roundNumber`, `timeLimitSeconds`, `wordCount`, `text`, `category`, `difficulty` |
| `EVENT.ROUND_FINISHED`   | `RoundFinishedEvent`             | `eventId`, `roundNumber`                             |
| `EVENT.BETWEEN_ROUNDS`   | `BetweenRoundsEvent`             | `eventId`, `delaySeconds`, `nextRoundNumber`         |
| `EVENT.RESULT_SUBMITTED` | `ParticipantResultSubmittedEvent` | `eventId`, `userId`, `roundNumber`, `score`, `wpm`, `accuracy`, `completionRate`, `errorRate`, `completionTime` |
| `EVENT.ALL_ABANDONED`    | `EventAllAbandonedEvent`         | `eventId`                                            |

### `EventListener` (infra/listeners)

Handles all domain events and orchestrates side effects:

| Listens to               | What it does                                                                 |
|--------------------------|------------------------------------------------------------------------------|
| `EVENT.STARTED`          | Emits `event:started` via WebSocket, then calls `StartRoundUseCase`          |
| `EVENT.FINISHED`         | Computes ranking, emits `event:finished` via WebSocket                       |
| `EVENT.INVITE`           | Publishes a `EventNotificationEvent` (notification module)                   |
| `EVENT.ROUND_STARTED`    | **Enqueues a BullMQ delayed job** (`close-round`) with `delay = timeLimitSeconds * 1000`. Emits `round:started` via WebSocket |
| `EVENT.ROUND_FINISHED`   | Emits `round:finished` via WebSocket. **Removes the delayed BullMQ job** if it still exists (important for early closure) |
| `EVENT.BETWEEN_ROUNDS`   | Emits `round:between` via WebSocket. After `delaySeconds` calls `StartRoundUseCase` |
| `EVENT.RESULT_SUBMITTED` | Emits `round:result` via WebSocket (real-time score broadcast)               |
| `EVENT.ALL_ABANDONED`    | Calls `FinishEventUseCase`                                                   |

---

## BullMQ — Round Timer

A `close-round` job is enqueued whenever a round starts. It acts as a safety-net timeout.

- **Queue name:** `events`
- **Job name:** `close-round`
- **Job ID pattern:** `round-{eventId}-{roundNumber}`
- **Processor:** `CloseRoundProcessor` (infra/jobs)
- **Behavior:** Calls `CloseRoundUseCase.execute(eventId, roundNumber)`.

### Early Round Closure

When all active participants submit their results before the timer expires, `SubmitRoundResultsUseCase` detects this and calls `CloseRoundUseCase` directly. The `EVENT.ROUND_FINISHED` listener then removes the now-unnecessary delayed BullMQ job.

**Flow:**
```
SubmitResult (last participant)
  → roundResults.length >= activeParticipants.length
  → CloseRoundUseCase.execute()
    → emits EVENT.ROUND_FINISHED
      → EventListener removes BullMQ job
    → emits EVENT.BETWEEN_ROUNDS (or finishes event)
```

---

## WebSocket Gateway (`EventGateway`)

Namespace: `/events`

### Client → Server Messages

| Message            | Payload                | Auth | Description                          |
|--------------------|------------------------|------|--------------------------------------|
| `event:join`       | `{ eventId }`          | ✅   | Join event room, receive current state |
| `event:progress`   | `{ eventId, typedChars, correctTypedChars, incorrectTypedChars, progress, completionTime? }` | ✅ | Broadcast typing progress in real-time |
| `event:leave`      | `{ eventId }`          | ✅   | Leave event, mark participant as abandoned |
| `ping`             | —                      | ✅   | Heartbeat, responds with `pong`      |

### Server → Client Events

| Event                      | When emitted                     |
|----------------------------|----------------------------------|
| `event:state`              | On join — full event snapshot    |
| `event:started`            | Event begins                     |
| `event:finished`           | Event ends (includes ranking)    |
| `round:started`            | New round begins (includes text) |
| `round:finished`           | Round ends                       |
| `round:between`            | Between-rounds countdown         |
| `round:result`             | A participant submitted results  |
| `event:participant_progress` | Real-time typing progress      |
| `event:all_abandoned`      | All participants left            |

---

## Important Patterns

1. **Never call `event.nextRound()` outside `StartRoundUseCase`** — it mutates state. Use `event.getNextRound()` for read-only checks.
2. **`CloseRoundUseCase` is the single entry point for ending a round** — both the BullMQ timer and early closure converge here.
3. **The BullMQ job is a safety net** — it ensures rounds always close, even if no one submits. Early closure is the happy path.
4. **`EventBusPort` wraps `EventEmitter2`** — all events are in-process; there is no external message broker.
5. **Repositories are abstract classes** (not interfaces) — Prisma implementations live in `infra/repo/`.
