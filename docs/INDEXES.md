# Indexes

All indexes are declared directly on the Mongoose schemas (`backend/src/models/*.js`), so they're created automatically the first time the app connects (Mongoose calls `createIndexes()` on startup in development). This was verified locally against a real MongoDB instance — see [Verification](#verification) below.

| Collection | Index | Type | Query it serves |
|---|---|---|---|
| `players` | `{ name: 1 }` | unique | Enforce no two players share a name; lookup by name |
| `players` | `{ email: 1 }` | unique, sparse | Enforce no two players share an email, while still allowing many players with no email |
| `games` | `{ status: 1 }` | — | Lobby: "show me games that are `waiting` / `active`" (`GET /api/games?status=...`) |
| `games` | `{ createdAt: -1 }` | — | Lobby: most recent games first |
| `gamePlayers` | `{ gameId: 1, playerId: 1 }` | unique, compound | Enforce a player can only join a given game once; also the lookup for "who is in this game" |
| `gamePlayers` | `{ playerId: 1 }` | — | Leaderboard aggregation's entry point: "all participations for this player, across all games" |
| `cards` | `{ gameId: 1, position: 1 }` | unique, compound | Enforce no two cards in one game share a board position; ordered board fetch |
| `cards` | `{ gameId: 1, isMatched: 1 }` | compound | "How many unmatched cards remain in this game?" (checked after every match to detect game completion) |
| `moves` | `{ gameId: 1, timestamp: -1 }` | compound | Move history for a game, newest first |
| `moves` | `{ playerId: 1 }` | — | Player accuracy aggregation: "all moves made by this player" |

## Why these and not others

Every index above backs a query that runs on the hot path of the app (every lobby refresh, every card flip, every leaderboard view) — not a hypothetical future query. Two of them (`players.name`, `gamePlayers` compound) exist primarily to **enforce a uniqueness constraint**, not for read speed; MongoDB unique indexes double as the data-integrity mechanism a relational `UNIQUE` constraint would provide, since there's no schema-level equivalent otherwise.

## Verification

Indexes were confirmed on a live local MongoDB replica set (`db.<collection>.getIndexes()`), and query-plan evidence was captured for the busiest one:

```js
db.games.find({ status: 'active' }).explain().queryPlanner.winningPlan
```
```json
{
  "stage": "FETCH",
  "inputStage": {
    "stage": "IXSCAN",
    "indexName": "status_1",
    "direction": "forward",
    "indexBounds": { "status": ["[\"active\", \"active\"]"] }
  }
}
```
The `IXSCAN` stage (rather than `COLLSCAN`) confirms MongoDB is using the `status_1` index instead of scanning every document, and `executionStats` for the same query showed `totalKeysExamined` equal to `nReturned` (2 keys examined, 2 documents returned) — i.e. the index narrowed the scan to exactly the matching documents rather than filtering after a full collection scan. The same `explain()` pattern can be run against any of the indexes above (e.g. swap in `db.moves.find({ gameId: ... }).sort({ timestamp: -1 })`) to show the same IXSCAN behavior during the viva.
