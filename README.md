# Memory Game — DBMS Course Project

A multiplayer Memory (Concentration) card-matching game. The game itself is the vehicle; the point of the project is the **database design and implementation** on MongoDB Atlas — normalized collections, explicit entity relationships, multi-document ACID transactions, indexing, and the aggregation framework. See [`/docs`](docs/) for the write-up aimed at grading/viva.

## Architecture

```
frontend/   Next.js (App Router) — lobby, game board, leaderboard UI. Talks to the backend only via fetch().
backend/    Express REST API — routes → controllers → Mongoose models → MongoDB Atlas.
docs/       Schema, normalization reasoning, transaction logic, indexes, aggregation pipelines.
```

The frontend and backend are two separate Node processes (not Next.js API routes) specifically so the database layer is a visibly distinct service — routes call controllers, controllers call Mongoose models, models talk to MongoDB.

```
backend/src/
  routes/        Express route definitions (URL -> controller function)
  controllers/   Request handling, validation, orchestration (incl. the transaction + aggregations)
  models/        Mongoose schemas: validation rules, indexes, relationships
  middleware/    Error handling, async wrapper
  config/db.js   MongoDB Atlas connection
  seed/seed.js   Demo data
```

## Documentation (start here for the DBMS write-up)

- [`docs/SCHEMA.md`](docs/SCHEMA.md) — collections, why each exists, normalization reasoning, ER diagram
- [`docs/TRANSACTIONS.md`](docs/TRANSACTIONS.md) — the flip-card transaction: what it touches and why it must be atomic
- [`docs/INDEXES.md`](docs/INDEXES.md) — every index, the query it serves, and `explain()` evidence
- [`docs/AGGREGATIONS.md`](docs/AGGREGATIONS.md) — the three aggregation pipelines with real captured output

## Setup

### 1. MongoDB Atlas

You need a MongoDB Atlas connection string (any tier — even the free M0 — works, since transactions just require a replica set, which every Atlas cluster is by default).

```bash
cd backend
cp .env.example .env
# edit .env and paste your connection string into MONGODB_URI
```

### 2. Backend

```bash
cd backend
npm install
npm run seed   # populates demo players + games (safe to re-run; it clears and reseeds)
npm run dev    # starts the API on http://localhost:4000
```

### 3. Frontend

```bash
cd frontend
npm install
cp .env.local.example .env.local   # NEXT_PUBLIC_API_URL, defaults to http://localhost:4000
npm run dev    # starts the UI on http://localhost:3000
```

Open `http://localhost:3000`. The seed script leaves one `waiting` game, one `active` game, and one `completed` game so the lobby, gameplay, and leaderboard pages all have something to show immediately.

## API summary

| Resource | Routes |
|---|---|
| Players (full CRUD) | `POST/GET /api/players`, `GET/PUT/DELETE /api/players/:id` |
| Games | `POST/GET /api/games`, `GET/PUT/DELETE /api/games/:id`, `POST /api/games/:id/join`, `POST /api/games/:id/start` |
| Gameplay | `POST /api/games/:id/flip` (the transactional operation), `GET /api/games/:id/moves` |
| Stats | `GET /api/leaderboard`, `GET /api/stats/games`, `GET /api/players/:id/stats` |

## What to point to during evaluation

- **Normalization reasoning:** [`docs/SCHEMA.md`](docs/SCHEMA.md) — in particular why player stats are computed rather than stored, and why `gamePlayers` exists as its own collection instead of an embedded array.
- **Relationships:** `gamePlayers` (many-to-many, players ↔ games) and `cards`/`moves` (one-to-many from `games`) — see the Mermaid ER diagram in `docs/SCHEMA.md`.
- **Transaction:** [`backend/src/controllers/gameplay.controller.js`](backend/src/controllers/gameplay.controller.js) `flipCard` — a `mongoose.startSession()` / `session.withTransaction()` spanning `cards`, `gamePlayers`, `games`, and `moves`.
- **Indexes:** [`docs/INDEXES.md`](docs/INDEXES.md) — includes real `explain()` output showing `IXSCAN` instead of `COLLSCAN`.
- **Aggregation:** [`docs/AGGREGATIONS.md`](docs/AGGREGATIONS.md) — three pipelines with verified example output, plus the reasoning for `$match`-first stage ordering.
- **Validation/integrity:** schema-level (`required`, `enum`, `unique`, custom validators in `backend/src/models/`) plus API-level checks that have no schema equivalent — turn order, "card already matched", and the referential-integrity check blocking deletion of a player who has game history (`backend/src/controllers/player.controller.js`).

## Notes on this build

- Verified locally end-to-end against a single-node MongoDB replica set (transactions require a replica set; Atlas provides this automatically) before handoff: player CRUD, game create/join/start, the flip transaction (both match and mismatch paths, turn advancement, game completion/winner detection, including ties), all three aggregation endpoints, unique-constraint and schema-validation error handling, and the referential-integrity check on player deletion.
- Card values in the demo deck are single alphanumeric characters (A, B, C, ...) rather than icons/emoji, to keep the board dependency-free and legible in raw API responses during a walkthrough.
- `GET /api/games/:id` deliberately omits the `value` of any card that is not matched and not currently flipped — an API-level projection rule (not expressible as schema validation) so the full board can't be read off the network response.
