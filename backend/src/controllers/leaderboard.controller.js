const mongoose = require('mongoose');
const GamePlayer = require('../models/GamePlayer');
const Game = require('../models/Game');
const Move = require('../models/Move');
const Player = require('../models/Player');
const { ApiError } = require('../middleware/ApiError');
const { asyncHandler } = require('../middleware/asyncHandler');

// Aggregation #1: per-player leaderboard. Deliberately computed at query
// time from gamePlayers + games rather than kept as a stored counter on
// Player, so there is nothing to keep in sync and no risk of drift.
const getLeaderboard = asyncHandler(async (req, res) => {
  const leaderboard = await GamePlayer.aggregate([
    {
      $lookup: {
        from: 'games',
        localField: 'gameId',
        foreignField: '_id',
        as: 'game',
      },
    },
    { $unwind: '$game' },
    { $match: { 'game.status': 'completed' } },
    {
      $addFields: {
        isWinner: { $in: ['$playerId', '$game.winnerIds'] },
      },
    },
    {
      $group: {
        _id: '$playerId',
        totalGames: { $sum: 1 },
        totalWins: { $sum: { $cond: ['$isWinner', 1, 0] } },
        totalPairsWon: { $sum: '$pairsWon' },
        avgPairsPerGame: { $avg: '$pairsWon' },
      },
    },
    {
      $addFields: {
        winRate: {
          $cond: [{ $eq: ['$totalGames', 0] }, 0, { $divide: ['$totalWins', '$totalGames'] }],
        },
      },
    },
    {
      $lookup: {
        from: 'players',
        localField: '_id',
        foreignField: '_id',
        as: 'player',
      },
    },
    { $unwind: '$player' },
    {
      $project: {
        _id: 0,
        playerId: '$_id',
        name: '$player.name',
        totalGames: 1,
        totalWins: 1,
        totalPairsWon: 1,
        avgPairsPerGame: { $round: ['$avgPairsPerGame', 2] },
        winRate: { $round: ['$winRate', 2] },
      },
    },
    { $sort: { totalWins: -1, winRate: -1, totalPairsWon: -1 } },
  ]);

  res.json(leaderboard);
});

// Aggregation #2: global game stats - average completed-game duration and
// average number of moves per completed game.
const getGameStats = asyncHandler(async (req, res) => {
  const [durationStats] = await Game.aggregate([
    { $match: { status: 'completed', startedAt: { $ne: null }, completedAt: { $ne: null } } },
    {
      $project: {
        durationMs: { $subtract: ['$completedAt', '$startedAt'] },
      },
    },
    {
      $group: {
        _id: null,
        totalCompletedGames: { $sum: 1 },
        avgDurationMs: { $avg: '$durationMs' },
      },
    },
  ]);

  const completedGameIds = await Game.find({ status: 'completed' }).distinct('_id');

  const [moveStats] = await Move.aggregate([
    { $match: { gameId: { $in: completedGameIds } } },
    { $group: { _id: '$gameId', moveCount: { $sum: 1 } } },
    { $group: { _id: null, avgMovesPerGame: { $avg: '$moveCount' } } },
  ]);

  res.json({
    totalCompletedGames: durationStats?.totalCompletedGames ?? 0,
    avgDurationMs: Math.round(durationStats?.avgDurationMs ?? 0),
    avgMovesPerGame: Math.round((moveStats?.avgMovesPerGame ?? 0) * 10) / 10,
  });
});

// Aggregation #3: a single player's move accuracy (matches / total flips).
const getPlayerStats = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const player = await Player.findById(id);
  if (!player) throw new ApiError(404, 'Player not found');

  const [accuracy] = await Move.aggregate([
    { $match: { playerId: new mongoose.Types.ObjectId(id) } },
    {
      $group: {
        _id: '$playerId',
        totalMoves: { $sum: 1 },
        matches: { $sum: { $cond: ['$wasMatch', 1, 0] } },
      },
    },
    {
      $addFields: {
        accuracyPct: {
          $cond: [
            { $eq: ['$totalMoves', 0] },
            0,
            { $round: [{ $multiply: [{ $divide: ['$matches', '$totalMoves'] }, 100] }, 1] },
          ],
        },
      },
    },
  ]);

  res.json({
    playerId: id,
    name: player.name,
    totalMoves: accuracy?.totalMoves ?? 0,
    matches: accuracy?.matches ?? 0,
    accuracyPct: accuracy?.accuracyPct ?? 0,
  });
});

module.exports = { getLeaderboard, getGameStats, getPlayerStats };
