# Schema Design

## Why 5 collections instead of one document per game

The obvious "quick" design for a card-matching game is a single `games` document that embeds its board, its players, and its move log. That was rejected for three reasons that map directly to relational normalization concerns even though MongoDB has no formal normal forms:

1. **Unbounded growth.** A game's `cards` array is fixed-size, but its `moves` log grows for as long as the game is played. Embedding an ever-growing array inside a parent document risks hitting MongoDB's 16MB document limit on long games and forces the *entire* document to be rewritten on every single move — the write-amplification problem that 1NF/2NF avoid by giving repeating groups their own table.
2. **Update targeting.** The core gameplay action (flip a card) only needs to touch one card's two boolean fields. If cards were embedded in `games`, updating one card would require MongoDB to locate and rewrite it inside a large parent document (and would make the positional-update queries in the transaction far more fragile) instead of a plain `findOneAndUpdate` on a small standalone document.
3. **Independent identity.** A `Player` exists independently of any single game (a player plays many games over time) and a `Move` is an immutable historical fact that should never be edited once written. Both have their own lifecycle, so they get their own collection — the same reasoning that puts `Customers` and `Orders` in separate relational tables instead of nesting orders inside customers.

## Collections

### `players`
```
_id, name (required, unique, 2-40 chars), email (optional, unique, validated), createdAt, updatedAt
```
No stats fields (wins, pairs matched, etc). See [Where do stats live?](#where-do-stats-live-normalization-decision) below.

### `games`
```
_id
status            enum: waiting | active | completed | cancelled
boardSize         { rows, cols }  — validated: rows*cols must be even
currentTurnPlayerId  ref -> players, nullable
currentFlips      [ref -> cards], length 0-2, transient scratch space for the turn in progress
winnerIds         [ref -> players]  — array so ties are representable without a separate mechanism
startedAt, completedAt, createdAt, updatedAt
```
The aggregate root of a play session. Deliberately does **not** embed its player list — see the many-to-many section below.

### `gamePlayers` (associative / junction entity)
```
_id, gameId (ref -> games), playerId (ref -> players),
turnOrder (int, determines whose turn is next),
pairsWon (int, default 0),
joinedAt
unique index on (gameId, playerId)
```
This is the **many-to-many relationship** between players and games: one player plays many games, one game has many players. Modeling it as its own collection — rather than an array of player refs on `games`, or a `games[]` array on `players` — is the direct NoSQL analogue of a relational bridge/junction table (e.g. `enrollments` between `students` and `courses`). It's also the natural home for `pairsWon`: that value is an attribute of the *participation*, not of the player (who might have different scores in different games) or of the game alone (which has one score per player, not one score total).

### `cards`
```
_id, gameId (ref -> games), value, position (int),
isFlipped (bool), isMatched (bool), matchedBy (ref -> players, nullable)
unique index on (gameId, position)
```
One-to-many: one game has many cards. A standalone collection so a single flip is a small, targeted update.

### `moves`
```
_id, gameId (ref -> games), playerId (ref -> players),
cardIds ([ref -> cards], exactly 2), wasMatch (bool), turnNumber (int), timestamp
```
One-to-many from both `games` and `players`. An immutable audit log — this is what gets replayed for move history and what the accuracy aggregation runs over. Never updated after insert, which is why it doesn't need `updatedAt`/`timestamps`.

## Where do stats live? (normalization decision)

Two candidate designs were considered for "how many games has this player won":

- **Denormalized**: store `totalWins`, `totalGames`, `winRate` directly on the `players` document, incrementing them whenever a game completes.
- **Computed** (chosen): store nothing; derive the leaderboard on read via an aggregation pipeline over `gamePlayers` + `games` ([details](AGGREGATIONS.md)).

The denormalized version is *faster to read* but introduces an update-anomaly risk that is exactly what normalization guards against in a relational schema: every game completion becomes a second write (to `players`) that must stay in sync with the source of truth (`games`/`gamePlayers`), and any bug, crash, or manual DB edit that skips that second write leaves the stored stat silently wrong forever. The computed version has a single source of truth (the actual games and their outcomes) and cannot drift. Given this is a course-scale app (not a high-traffic leaderboard needing sub-millisecond reads), correctness-by-construction was chosen over the read-speed optimization. `gamePlayers.pairsWon` is the one exception — it's kept as a live counter because it *must* be updated transactionally as part of the flip operation anyway (see [TRANSACTIONS.md](TRANSACTIONS.md)), so there's no extra sync step to get wrong.

## Entity-relationship diagram

```mermaid
erDiagram
    PLAYERS ||--o{ GAME_PLAYERS : "participates in"
    GAMES   ||--o{ GAME_PLAYERS : "has participants"
    GAMES   ||--o{ CARDS        : "has"
    GAMES   ||--o{ MOVES        : "has"
    PLAYERS ||--o{ MOVES        : "makes"
    CARDS   }o--o{ MOVES        : "flipped in"

    PLAYERS {
        ObjectId _id
        string name
        string email
        date createdAt
    }
    GAMES {
        ObjectId _id
        string status
        object boardSize
        ObjectId currentTurnPlayerId
        ObjectId_array winnerIds
        date startedAt
        date completedAt
    }
    GAME_PLAYERS {
        ObjectId _id
        ObjectId gameId
        ObjectId playerId
        int turnOrder
        int pairsWon
    }
    CARDS {
        ObjectId _id
        ObjectId gameId
        string value
        int position
        bool isFlipped
        bool isMatched
        ObjectId matchedBy
    }
    MOVES {
        ObjectId _id
        ObjectId gameId
        ObjectId playerId
        ObjectId_array cardIds
        bool wasMatch
        int turnNumber
    }
```

**Relationships demonstrated:**
- One-to-many: `games` → `cards`, `games` → `moves`, `players` → `moves`
- Many-to-many: `players` ↔ `games`, realized through the `gamePlayers` junction collection (not an embedded array), with `turnOrder` and `pairsWon` as relationship attributes

## Deviations from the originally suggested design

- Added a `gamePlayers` junction collection instead of embedding `players[]` on `games` — needed to represent the many-to-many relationship with per-participation attributes (`turnOrder`, `pairsWon`) cleanly, and to demonstrate a junction-collection pattern for the viva.
- Added `cancelled` to the `games.status` enum (not in the original waiting/active/completed list) so `PUT /games/:id` has a real, meaningful CRUD update to perform (cancel a game before it starts) rather than being a no-op endpoint.
- Chose **computed stats** (aggregation) over a `scores` collection, and over storing summary stats on `players` — justified above.
