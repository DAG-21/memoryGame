# Aggregation Pipelines

All three endpoints below are implemented in [`backend/src/controllers/leaderboard.controller.js`](../backend/src/controllers/leaderboard.controller.js). None of them pull raw documents into Node and compute the summary in JavaScript — the grouping, joining, and arithmetic all happen inside MongoDB via the aggregation framework, which is the point being demonstrated.

## 1. Leaderboard — `GET /api/leaderboard`

**Goal:** per player, across all *completed* games — total games played, total wins, win rate, total pairs won, average pairs per game.

**Pipeline:**
```js
GamePlayer.aggregate([
  { $lookup: { from: 'games', localField: 'gameId', foreignField: '_id', as: 'game' } },
  { $unwind: '$game' },
  { $match: { 'game.status': 'completed' } },
  { $addFields: { isWinner: { $in: ['$playerId', '$game.winnerIds'] } } },
  { $group: {
      _id: '$playerId',
      totalGames: { $sum: 1 },
      totalWins: { $sum: { $cond: ['$isWinner', 1, 0] } },
      totalPairsWon: { $sum: '$pairsWon' },
      avgPairsPerGame: { $avg: '$pairsWon' },
  } },
  { $addFields: { winRate: { $cond: [{ $eq: ['$totalGames', 0] }, 0, { $divide: ['$totalWins', '$totalGames'] }] } } },
  { $lookup: { from: 'players', localField: '_id', foreignField: '_id', as: 'player' } },
  { $unwind: '$player' },
  { $project: { _id: 0, playerId: '$_id', name: '$player.name', totalGames: 1, totalWins: 1,
                totalPairsWon: 1, avgPairsPerGame: { $round: ['$avgPairsPerGame', 2] },
                winRate: { $round: ['$winRate', 2] } } },
  { $sort: { totalWins: -1, winRate: -1, totalPairsWon: -1 } },
])
```

**Why it starts from `gamePlayers` and not `games` or `players`:** the leaderboard is fundamentally a question about the *participation* relationship (one row per player-per-game), so the junction collection is the natural starting point — this mirrors a relational query that would `SELECT ... FROM enrollments JOIN games JOIN players GROUP BY player_id`.

**Verified example output** (captured against a real completed game during development, two players):
```json
[
  { "playerId": "...acd", "name": "Asha",  "totalGames": 2, "totalWins": 2, "totalPairsWon": 5, "avgPairsPerGame": 2.5, "winRate": 1   },
  { "playerId": "...ace", "name": "Rohan", "totalGames": 2, "totalWins": 0, "totalPairsWon": 1, "avgPairsPerGame": 0.5, "winRate": 0   }
]
```

## 2. Game stats — `GET /api/stats/games`

**Goal:** average duration and average move count across all completed games — two separate metrics from two different collections, merged in the controller.

**Pipeline (duration, from `games`):**
```js
Game.aggregate([
  { $match: { status: 'completed', startedAt: { $ne: null }, completedAt: { $ne: null } } },
  { $project: { durationMs: { $subtract: ['$completedAt', '$startedAt'] } } },
  { $group: { _id: null, totalCompletedGames: { $sum: 1 }, avgDurationMs: { $avg: '$durationMs' } } },
])
```

**Pipeline (move count, from `moves`):** a two-stage group — first collapse moves per game, then average that count across games — is necessary because `$avg` over raw moves would average per-move, not per-game:
```js
Move.aggregate([
  { $match: { gameId: { $in: completedGameIds } } },
  { $group: { _id: '$gameId', moveCount: { $sum: 1 } } },
  { $group: { _id: null, avgMovesPerGame: { $avg: '$moveCount' } } },
])
```

**Verified example output:**
```json
{ "totalCompletedGames": 1, "avgDurationMs": 300000, "avgMovesPerGame": 5 }
```

## 3. Player accuracy — `GET /api/players/:id/stats`

**Goal:** a single player's flip accuracy — matches divided by total flip attempts — computed from the immutable `moves` log.

**Pipeline:**
```js
Move.aggregate([
  { $match: { playerId: new mongoose.Types.ObjectId(id) } },
  { $group: { _id: '$playerId', totalMoves: { $sum: 1 }, matches: { $sum: { $cond: ['$wasMatch', 1, 0] } } } },
  { $addFields: { accuracyPct: {
      $cond: [{ $eq: ['$totalMoves', 0] }, 0,
              { $round: [{ $multiply: [{ $divide: ['$matches', '$totalMoves'] }, 100] }, 1] }] } } },
])
```

**Verified example output** (a player with 1 match out of 2 attempted flips):
```json
{ "playerId": "...acf", "name": "Meera", "totalMoves": 2, "matches": 1, "accuracyPct": 50 }
```

## Why aggregation instead of "fetch and compute in JS"

Pulling every `gamePlayers`/`games`/`moves` document over the wire and summing them in Node would work for a course-project dataset, but it means: (1) the database sends far more data than the client needs, (2) the summarization logic lives in application code instead of being expressible and inspectable as a declarative pipeline, and (3) it can't take advantage of indexes the way a `$match` stage early in a pipeline can. The `$match { status: 'completed' }` / `$match { gameId: ... }` stages in the pipelines above are placed first specifically so MongoDB can use the `games.status` and `moves.gameId` indexes ([INDEXES.md](INDEXES.md)) before the more expensive `$lookup`/`$group` stages run.
