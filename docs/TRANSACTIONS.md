# Transactions

## Where: `POST /api/games/:id/flip`

Implemented in [`backend/src/controllers/gameplay.controller.js`](../backend/src/controllers/gameplay.controller.js).

## Why this operation needs to be atomic

A single turn is two calls to `/flip` (one per card). The **second** call — the one that resolves whether the pair matches — has to make a coordinated update across **four different collections** in one step:

| Collection | What changes |
|---|---|
| `cards` | Both flipped cards: `isMatched`/`matchedBy` (on a match) or `isFlipped` reset to `false` (on a mismatch) |
| `gamePlayers` | `pairsWon` incremented for the acting player, on a match |
| `games` | `currentFlips` cleared, and either `currentTurnPlayerId` advances (mismatch) or `status`/`completedAt`/`winnerIds` are set (last pair matched) |
| `moves` | A new immutable record of the attempt is appended |

These are four separate documents in four separate collections. MongoDB guarantees atomicity for a single document write, but nothing here is a single document — so without an explicit transaction, a crash or network failure between any two of these writes leaves the game in a state that's wrong in a way the application can't self-heal from. Concretely, without a transaction:

- A crash after updating `cards` (marking a pair matched) but before updating `gamePlayers` would **credit a match with no score** — the board shows the pair gone, but nobody's `pairsWon` reflects it, so the eventual winner calculation is wrong.
- A crash after incrementing `pairsWon` but before writing the `moves` record would leave the score correct but the audit trail (and the accuracy aggregation, which reads from `moves`) permanently short one entry, with no way to tell that happened.
- A crash after resetting `isFlipped` on a mismatch but before advancing `currentTurnPlayerId` would leave the board looking correct but **stuck on the wrong player's turn** indefinitely — a bug a player would hit immediately and can't work around.

None of these are hypothetical edge cases specific to this app — they're the general "partial multi-document write" failure mode that ACID transactions exist to close off, which is why this operation was chosen as the transaction to highlight for the DBMS grading criteria.

## How it's implemented

```js
const session = await mongoose.startSession();
try {
  await session.withTransaction(async () => {
    // 1. Validate: game active, correct player's turn, card not already matched/flipped
    // 2. Mark card face-up; if this is the first flip of the turn, save and return early
    // 3. On the second flip: compare both cards' values
    //    - match:    mark both isMatched, matchedBy; $inc gamePlayers.pairsWon;
    //                if no cards remain, set games.status = 'completed' and compute winnerIds
    //                (max pairsWon, ties included) -- currentTurnPlayerId is left unchanged
    //                so the same player goes again
    //    - mismatch: reset both cards' isFlipped; advance games.currentTurnPlayerId
    //                to the next player by turnOrder
    // 4. Insert the Move audit record
  });
} finally {
  session.endSession();
}
```

Every read and write inside the callback is passed the same `session`, so MongoDB either commits all of them together or (on any thrown error — including the application's own validation errors, like "not your turn") rolls back all of them together. The first flip of a turn is technically also wrapped in a transaction (touching `games` and `cards`), even though it's simple enough not to strictly need one, so the whole gameplay action is consistently transactional rather than having a special case.

## What requires a replica set

Multi-document transactions require the MongoDB deployment to be a replica set (they rely on the oplog). This is not an extra requirement for this project: **every MongoDB Atlas cluster, including the free M0 tier, is provisioned as a replica set by default**, so no special configuration is needed beyond using Atlas. For local development against a standalone `mongod`, transactions will fail with an error naming the missing replica set — the fix is to run `mongod --replSet <name>` and call `rs.initiate()` once, exactly as was done to verify this feature during development.
