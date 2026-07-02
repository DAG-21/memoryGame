// Populates a small, demo-ready dataset: 4 players, one completed game with
// full move history (so the aggregation endpoints have something to show),
// one active game mid-play, and one game still waiting for players.
require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const Player = require('../models/Player');
const Game = require('../models/Game');
const GamePlayer = require('../models/GamePlayer');
const Card = require('../models/Card');
const Move = require('../models/Move');
const { buildDeck } = require('../utils/cardDeck');

async function clearCollections() {
  await Promise.all([
    Player.deleteMany({}),
    Game.deleteMany({}),
    GamePlayer.deleteMany({}),
    Card.deleteMany({}),
    Move.deleteMany({}),
  ]);
}

async function seedPlayers() {
  return Player.create([
    { name: 'Asha', email: 'asha@example.com' },
    { name: 'Rohan', email: 'rohan@example.com' },
    { name: 'Meera', email: 'meera@example.com' },
    { name: 'Dev', email: 'dev@example.com' },
  ]);
}

// Builds a fully completed 2x2-pair game (4x2 board = 4 pairs) between two
// players with a plausible move history, so the leaderboard/stats
// aggregations have real data to summarize.
async function seedCompletedGame(players) {
  const [asha, rohan] = players;
  const rows = 2;
  const cols = 4; // 8 cards, 4 pairs
  const deck = buildDeck(rows, cols);

  const game = await Game.create({
    boardSize: { rows, cols },
    status: 'completed',
    startedAt: new Date(Date.now() - 5 * 60 * 1000),
    completedAt: new Date(),
  });

  const gp1 = await GamePlayer.create({ gameId: game._id, playerId: asha._id, turnOrder: 0, pairsWon: 3 });
  const gp2 = await GamePlayer.create({ gameId: game._id, playerId: rohan._id, turnOrder: 1, pairsWon: 1 });

  const cards = await Card.insertMany(
    deck.map((c) => ({ gameId: game._id, value: c.value, position: c.position, isMatched: true }))
  );

  // Assign matchedBy so 3 pairs belong to Asha and 1 pair to Rohan, matching pairsWon above.
  const pairsByValue = cards.reduce((acc, c) => {
    (acc[c.value] ||= []).push(c);
    return acc;
  }, {});
  const pairEntries = Object.values(pairsByValue);
  let turnNumber = 1;
  const moves = [];

  for (let i = 0; i < pairEntries.length; i += 1) {
    const [c1, c2] = pairEntries[i];
    const winner = i < 3 ? asha : rohan;
    await Card.updateMany({ _id: { $in: [c1._id, c2._id] } }, { matchedBy: winner._id });
    moves.push({
      gameId: game._id,
      playerId: winner._id,
      cardIds: [c1._id, c2._id],
      wasMatch: true,
      turnNumber: turnNumber++,
    });
  }
  // A couple of missed attempts for realism (feeds the accuracy aggregation).
  moves.push({
    gameId: game._id,
    playerId: rohan._id,
    cardIds: [cards[0]._id, cards[1]._id],
    wasMatch: false,
    turnNumber: turnNumber++,
  });

  await Move.insertMany(moves);

  game.winnerIds = [asha._id];
  await game.save();

  return game;
}

// Active game: cards dealt, one pair already matched, turn sitting with the
// second player - good for exercising the /flip endpoint live in a demo.
async function seedActiveGame(players) {
  const [meera, dev] = players.slice(2);
  const rows = 2;
  const cols = 4;
  const deck = buildDeck(rows, cols);

  const game = await Game.create({
    boardSize: { rows, cols },
    status: 'active',
    startedAt: new Date(),
    currentTurnPlayerId: dev._id,
  });

  await GamePlayer.create({ gameId: game._id, playerId: meera._id, turnOrder: 0, pairsWon: 1 });
  await GamePlayer.create({ gameId: game._id, playerId: dev._id, turnOrder: 1, pairsWon: 0 });

  const cards = await Card.insertMany(
    deck.map((c) => ({ gameId: game._id, value: c.value, position: c.position }))
  );

  const [firstPairA, firstPairB] = Object.values(
    cards.reduce((acc, c) => {
      (acc[c.value] ||= []).push(c);
      return acc;
    }, {})
  )[0];

  await Card.updateMany(
    { _id: { $in: [firstPairA._id, firstPairB._id] } },
    { isMatched: true, matchedBy: meera._id }
  );
  await Move.create({
    gameId: game._id,
    playerId: meera._id,
    cardIds: [firstPairA._id, firstPairB._id],
    wasMatch: true,
    turnNumber: 1,
  });

  return game;
}

async function seedWaitingGame(players) {
  const [asha] = players;
  const game = await Game.create({ boardSize: { rows: 3, cols: 4 } });
  await GamePlayer.create({ gameId: game._id, playerId: asha._id, turnOrder: 0 });
  return game;
}

async function main() {
  await connectDB();
  console.log('[seed] clearing existing collections...');
  await clearCollections();

  console.log('[seed] creating players...');
  const players = await seedPlayers();

  console.log('[seed] creating completed game with move history...');
  await seedCompletedGame(players);

  console.log('[seed] creating active in-progress game...');
  await seedActiveGame(players);

  console.log('[seed] creating waiting-for-players game...');
  await seedWaitingGame(players);

  console.log('[seed] done.');
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('[seed] failed:', err);
  process.exit(1);
});
