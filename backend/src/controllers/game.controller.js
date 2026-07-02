const mongoose = require('mongoose');
const Game = require('../models/Game');
const GamePlayer = require('../models/GamePlayer');
const Card = require('../models/Card');
const Move = require('../models/Move');
const Player = require('../models/Player');
const { buildDeck } = require('../utils/cardDeck');
const { ApiError } = require('../middleware/ApiError');
const { asyncHandler } = require('../middleware/asyncHandler');

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 4;

// Attaches the joined players (name + turnOrder + pairsWon) to a plain game
// object. Kept as an explicit helper (rather than a $lookup on every read)
// because most reads are single-game reads where two simple queries plus a
// populate are cheaper to reason about than an aggregation.
async function withParticipants(game) {
  const participants = await GamePlayer.find({ gameId: game._id })
    .sort({ turnOrder: 1 })
    .populate('playerId', 'name');

  return {
    ...game.toObject(),
    players: participants.map((p) => ({
      playerId: p.playerId._id,
      name: p.playerId.name,
      turnOrder: p.turnOrder,
      pairsWon: p.pairsWon,
    })),
  };
}

const createGame = asyncHandler(async (req, res) => {
  const { rows, cols, hostPlayerId } = req.body;

  if (!rows || !cols) throw new ApiError(400, 'rows and cols are required');
  if (!hostPlayerId) throw new ApiError(400, 'hostPlayerId is required');

  const host = await Player.findById(hostPlayerId);
  if (!host) throw new ApiError(404, 'hostPlayerId does not reference an existing player');

  const game = await Game.create({ boardSize: { rows, cols } });
  await GamePlayer.create({ gameId: game._id, playerId: hostPlayerId, turnOrder: 0 });

  res.status(201).json(await withParticipants(game));
});

const listGames = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;

  const games = await Game.find(filter).sort({ createdAt: -1 });
  const withPlayers = await Promise.all(games.map(withParticipants));
  res.json(withPlayers);
});

const getGame = asyncHandler(async (req, res) => {
  const game = await Game.findById(req.params.id);
  if (!game) throw new ApiError(404, 'Game not found');

  // Projection rule: hide the value of any card that is not matched and not
  // currently flipped, so the API response can't be used to see the whole
  // board through devtools. This is an API-level integrity/anti-cheat rule
  // that has no equivalent at the schema-validation level.
  const cards = await Card.find({ gameId: game._id }).sort({ position: 1 });
  const safeCards = cards.map((c) => ({
    _id: c._id,
    position: c.position,
    isFlipped: c.isFlipped,
    isMatched: c.isMatched,
    matchedBy: c.matchedBy,
    value: c.isFlipped || c.isMatched ? c.value : null,
  }));

  res.json({ ...(await withParticipants(game)), cards: safeCards });
});

const updateGame = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const game = await Game.findById(req.params.id);
  if (!game) throw new ApiError(404, 'Game not found');

  if (status === 'cancelled') {
    if (game.status !== 'waiting') {
      throw new ApiError(409, 'Only a game that has not started can be cancelled');
    }
    game.status = 'cancelled';
    await game.save();
  } else {
    throw new ApiError(400, "Only { status: 'cancelled' } is supported through this endpoint");
  }

  res.json(await withParticipants(game));
});

const deleteGame = asyncHandler(async (req, res) => {
  const game = await Game.findById(req.params.id);
  if (!game) throw new ApiError(404, 'Game not found');

  // Deleting an active or completed game would silently erase in-progress
  // play or leaderboard history, so only pre-play games can be removed.
  if (!['waiting', 'cancelled'].includes(game.status)) {
    throw new ApiError(409, 'Only a waiting or cancelled game can be deleted');
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await Card.deleteMany({ gameId: game._id }).session(session);
      await GamePlayer.deleteMany({ gameId: game._id }).session(session);
      await Move.deleteMany({ gameId: game._id }).session(session);
      await Game.deleteOne({ _id: game._id }).session(session);
    });
  } finally {
    session.endSession();
  }

  res.status(204).send();
});

const joinGame = asyncHandler(async (req, res) => {
  const { playerId } = req.body;
  if (!playerId) throw new ApiError(400, 'playerId is required');

  const game = await Game.findById(req.params.id);
  if (!game) throw new ApiError(404, 'Game not found');
  if (game.status !== 'waiting') throw new ApiError(409, 'Game is not accepting new players');

  const player = await Player.findById(playerId);
  if (!player) throw new ApiError(404, 'Player not found');

  const existing = await GamePlayer.findOne({ gameId: game._id, playerId });
  if (existing) throw new ApiError(409, 'Player has already joined this game');

  const count = await GamePlayer.countDocuments({ gameId: game._id });
  if (count >= MAX_PLAYERS) throw new ApiError(409, `Game already has the maximum of ${MAX_PLAYERS} players`);

  await GamePlayer.create({ gameId: game._id, playerId, turnOrder: count });

  res.status(201).json(await withParticipants(game));
});

const startGame = asyncHandler(async (req, res) => {
  const game = await Game.findById(req.params.id);
  if (!game) throw new ApiError(404, 'Game not found');
  if (game.status !== 'waiting') throw new ApiError(409, 'Game has already been started');

  const participants = await GamePlayer.find({ gameId: game._id }).sort({ turnOrder: 1 });
  if (participants.length < MIN_PLAYERS) {
    throw new ApiError(409, `A game needs at least ${MIN_PLAYERS} players to start`);
  }

  const { rows, cols } = game.boardSize;
  const deck = buildDeck(rows, cols);

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await Card.insertMany(
        deck.map((c) => ({ gameId: game._id, value: c.value, position: c.position })),
        { session }
      );
      game.status = 'active';
      game.startedAt = new Date();
      game.currentTurnPlayerId = participants[0].playerId;
      await game.save({ session });
    });
  } finally {
    session.endSession();
  }

  res.json(await withParticipants(game));
});

module.exports = {
  createGame,
  listGames,
  getGame,
  updateGame,
  deleteGame,
  joinGame,
  startGame,
  MIN_PLAYERS,
  MAX_PLAYERS,
};
