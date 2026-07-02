const Player = require('../models/Player');
const GamePlayer = require('../models/GamePlayer');
const { ApiError } = require('../middleware/ApiError');
const { asyncHandler } = require('../middleware/asyncHandler');

const createPlayer = asyncHandler(async (req, res) => {
  const { name, email } = req.body;
  const player = await Player.create({ name, email });
  res.status(201).json(player);
});

const listPlayers = asyncHandler(async (req, res) => {
  const players = await Player.find().sort({ name: 1 });
  res.json(players);
});

const getPlayer = asyncHandler(async (req, res) => {
  const player = await Player.findById(req.params.id);
  if (!player) throw new ApiError(404, 'Player not found');
  res.json(player);
});

const updatePlayer = asyncHandler(async (req, res) => {
  const { name, email } = req.body;
  const player = await Player.findByIdAndUpdate(
    req.params.id,
    { name, email },
    { new: true, runValidators: true }
  );
  if (!player) throw new ApiError(404, 'Player not found');
  res.json(player);
});

const deletePlayer = asyncHandler(async (req, res) => {
  // API-level referential-integrity check: Mongo has no foreign keys, so we
  // enforce "can't delete a player who has participated in a game" here,
  // the same way a relational schema would with ON DELETE RESTRICT.
  const participation = await GamePlayer.findOne({ playerId: req.params.id });
  if (participation) {
    throw new ApiError(409, 'Cannot delete a player who has participated in a game');
  }

  const player = await Player.findByIdAndDelete(req.params.id);
  if (!player) throw new ApiError(404, 'Player not found');
  res.status(204).send();
});

module.exports = { createPlayer, listPlayers, getPlayer, updatePlayer, deletePlayer };
